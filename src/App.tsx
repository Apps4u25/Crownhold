import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BOARD_TILES,
  INITIAL_STARTING_CASH,
  MARKET_CYCLE_ORDER,
  MARKET_DECK,
  MARKET_PHASES,
  PLAYER_PRESETS,
} from './game/boardData';
import {
  calculateNetWorth,
  calculateRent,
  canBuildOnTile,
  createInitialProperties,
  evaluateTradeForAI,
  generateAITradeOffer,
  getAIMaxAuctionBid,
  getEffectiveBuildCost,
  getMortgageValue,
  getOwnedDistricts,
  getRedeemCost,
  liquidateForDebt,
  runAIDevelopmentStep,
  shouldAIBuyProperty,
} from './game/economyEngine';
import {
  AuctionState,
  CameraPreset,
  GameLogEntry,
  IncomingTradeProposal,
  MarketCard,
  MarketPhaseId,
  MatchSettings,
  NetWorthSnapshot,
  Player,
  PropertyState,
  TradeOffer,
  TurnPhase,
} from './game/types';
import { CrownholdScene } from './scene/CrownholdScene';
import { AudioCategory, AudioVolumes, soundEngine } from './audio/soundEngine';
import { TitleScreen } from './components/TitleScreen';
import { GameHUD } from './components/GameHUD';
import { TradeModal } from './components/TradeModal';
import { IncomingTradeModal } from './components/IncomingTradeModal';
import { AuctionModal } from './components/AuctionModal';
import { PortfolioModal } from './components/PortfolioModal';
import { PauseModal } from './components/PauseModal';
import { MatchSummaryModal } from './components/MatchSummaryModal';
import { GameOverModal } from './components/GameOverModal';
import { ExecutedTradeSummary, TradeToast } from './components/TradeToast';

const SAVED_MATCH_KEY = 'crownhold_saved_match_v1';

const DEFAULT_MATCH_SETTINGS: MatchSettings = {
  playerCount: 3,
  seatTypes: ['human', 'ai', 'ai', 'ai'],
  startingCash: INITIAL_STARTING_CASH,
  monopoliesToWin: 3,
};

interface SavedMatchState {
  matchSettings: MatchSettings;
  players: Player[];
  properties: Record<number, PropertyState>;
  currentPlayerIndex: number;
  turnPhase: TurnPhase;
  turnNumber: number;
  marketPhaseId: MarketPhaseId;
  clearingPool: number;
  lastDice: [number, number] | null;
  logs: GameLogEntry[];
  netWorthHistory: NetWorthSnapshot[];
}

function loadSavedMatch(): SavedMatchState | null {
  try {
    const raw = window.localStorage.getItem(SAVED_MATCH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedMatchState;
    if (!parsed || !Array.isArray(parsed.players) || !parsed.properties) return null;
    return parsed;
  } catch {
    return null;
  }
}

function clearSavedMatch(): void {
  try {
    window.localStorage.removeItem(SAVED_MATCH_KEY);
  } catch {
    // Ignore storage errors
  }
}

function buildNetWorthSnapshot(
  turn: number,
  playerList: Player[],
  props: Record<number, PropertyState>,
  phaseId: MarketPhaseId
): NetWorthSnapshot {
  const values: Record<string, number> = {};
  for (const p of playerList) {
    values[p.id] = calculateNetWorth(p, props, phaseId);
  }
  return { turn, values };
}

function createPlayers(settings: MatchSettings): Player[] {
  return PLAYER_PRESETS.slice(0, settings.playerCount).map((preset, idx) => {
    const isHuman = settings.seatTypes[idx] === 'human';
    return {
      id: `p_${idx}`,
      name: idx === 0 && isHuman ? 'You' : isHuman ? `Player ${idx + 1}` : preset.name,
      isHuman,
      personality: isHuman ? undefined : preset.personality,
      color: preset.color,
      accentHex: preset.accentHex,
      tokenStyle: preset.tokenStyle,
      cash: settings.startingCash,
      position: 0,
      detainedTurns: 0,
      exemptionCards: 0,
      bankrupt: false,
    };
  });
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<CrownholdScene | null>(null);

  const [screen, setScreen] = useState<'title' | 'playing'>('title');
  const [paused, setPaused] = useState(false);
  const [matchSettings, setMatchSettings] = useState<MatchSettings>(DEFAULT_MATCH_SETTINGS);
  const [savedMatch, setSavedMatch] = useState<SavedMatchState | null>(() => loadSavedMatch());
  const [muted, setMuted] = useState(false);
  const [audioVolumes, setAudioVolumes] = useState<AudioVolumes>(() =>
    soundEngine.getVolumes()
  );
  const [contextLost, setContextLost] = useState(false);

  // Core game state
  const [players, setPlayers] = useState<Player[]>(() => createPlayers(DEFAULT_MATCH_SETTINGS));
  const [properties, setProperties] = useState<Record<number, PropertyState>>(() =>
    createInitialProperties()
  );
  const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0);
  const [turnPhase, setTurnPhase] = useState<TurnPhase>('awaiting_roll');
  const [turnNumber, setTurnNumber] = useState(1);
  const [marketPhaseId, setMarketPhaseId] = useState<MarketPhaseId>('expansion');
  const [clearingPool, setClearingPool] = useState(150);
  const [lastDice, setLastDice] = useState<[number, number] | null>(null);
  const [activeMarketCard, setActiveMarketCard] = useState<MarketCard | null>(null);
  const [auction, setAuction] = useState<AuctionState | null>(null);
  const [netWorthHistory, setNetWorthHistory] = useState<NetWorthSnapshot[]>(() => [
    buildNetWorthSnapshot(1, createPlayers(DEFAULT_MATCH_SETTINGS), createInitialProperties(), 'expansion'),
  ]);
  const [winnerInfo, setWinnerInfo] = useState<{
    winner: Player;
    reason: string;
  } | null>(null);

  // UI overlays
  const [selectedTileIndex, setSelectedTileIndex] = useState<number | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showPortfolio, setShowPortfolio] = useState(false);
  const [showTrade, setShowTrade] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [tradeInitialRivalId, setTradeInitialRivalId] = useState<string | undefined>(undefined);
  const [tradeHumanId, setTradeHumanId] = useState<string | undefined>(undefined);
  const [incomingProposal, setIncomingProposal] =
    useState<IncomingTradeProposal | null>(null);
  const [tradeNotification, setTradeNotification] =
    useState<ExecutedTradeSummary | null>(null);
  const [logs, setLogs] = useState<GameLogEntry[]>([]);

  const logIdRef = useRef(1);
  const tradeToastIdRef = useRef(1);
  const timerRef = useRef<number | null>(null);
  const lastAiTradeTurnRef = useRef<number>(0);
  const pendingResumeAiTurnRef = useRef<boolean>(false);

  const addLog = useCallback((text: string, turn: number, playerColor?: string) => {
    setLogs((prev) => [
      { id: logIdRef.current++, turn, text, playerColor },
      ...prev.slice(0, 24),
    ]);
  }, []);

  // Mount isolated Three.js canvas once
  useEffect(() => {
    if (!canvasMountRef.current) return;
    const sc = new CrownholdScene(canvasMountRef.current, {
      onSelectTile: (idx) => {
        setSelectedTileIndex(idx);
      },
      onContextLost: (lost) => setContextLost(lost),
    });
    sceneRef.current = sc;
    sc.syncPlayers(players);
    sc.syncProperties(properties, players);

    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      soundEngine.stopAmbient();
      sc.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep 3D scene synced with game state
  useEffect(() => {
    const sc = sceneRef.current;
    if (!sc) return;
    sc.syncPlayers(players);
    sc.syncProperties(properties, players);
  }, [players, properties]);

  useEffect(() => {
    sceneRef.current?.setMarketPhase(marketPhaseId);
  }, [marketPhaseId]);

  useEffect(() => {
    const active = players[currentPlayerIndex];
    sceneRef.current?.setActivePlayer(active ? active.id : null);
  }, [currentPlayerIndex, players]);

  useEffect(() => {
    sceneRef.current?.setSelectedTile(selectedTileIndex);
  }, [selectedTileIndex]);

  const checkVictory = useCallback(
    (
      nextPlayers: Player[],
      nextProps: Record<number, PropertyState>,
      phaseId: MarketPhaseId
    ): boolean => {
      const solvent = nextPlayers.filter((p) => !p.bankrupt);
      if (solvent.length === 1) {
        setNetWorthHistory((prev) => [
          ...prev,
          buildNetWorthSnapshot(turnNumber, nextPlayers, nextProps, phaseId),
        ]);
        setWinnerInfo({
          winner: solvent[0],
          reason: 'All rival tycoons were driven into bankruptcy.',
        });
        setTurnPhase('game_over');
        clearSavedMatch();
        setSavedMatch(null);
        soundEngine.playVictory();
        return true;
      }

      if (matchSettings.monopoliesToWin !== null) {
        for (const p of solvent) {
          const ownedDistricts = getOwnedDistricts(p.id, nextProps);
          if (ownedDistricts.length >= matchSettings.monopoliesToWin) {
            setNetWorthHistory((prev) => [
              ...prev,
              buildNetWorthSnapshot(turnNumber, nextPlayers, nextProps, phaseId),
            ]);
            setWinnerInfo({
              winner: p,
              reason: `Monopolized ${ownedDistricts.length} complete city districts simultaneously.`,
            });
            setTurnPhase('game_over');
            clearSavedMatch();
            setSavedMatch(null);
            soundEngine.playVictory();
            return true;
          }
        }
      }

      return false;
    },
    [matchSettings.monopoliesToWin, turnNumber]
  );

  const startNewMatch = useCallback((settings: MatchSettings) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    clearSavedMatch();
    setSavedMatch(null);
    lastAiTradeTurnRef.current = 0;
    pendingResumeAiTurnRef.current = false;

    const freshPlayers = createPlayers(settings);
    const freshProps = createInitialProperties();
    const initialSnap = buildNetWorthSnapshot(1, freshPlayers, freshProps, 'expansion');

    setMatchSettings(settings);
    setPlayers(freshPlayers);
    setProperties(freshProps);
    setCurrentPlayerIndex(0);
    setTurnPhase(freshPlayers[0]?.isHuman ? 'awaiting_roll' : 'ai_thinking');
    setTurnNumber(1);
    setMarketPhaseId('expansion');
    setClearingPool(150);
    setLastDice(null);
    setActiveMarketCard(null);
    setAuction(null);
    setNetWorthHistory([initialSnap]);
    setWinnerInfo(null);
    setSelectedTileIndex(null);
    setShowPortfolio(false);
    setShowTrade(false);
    setShowSummary(false);
    setTradeInitialRivalId(undefined);
    setTradeHumanId(undefined);
    setIncomingProposal(null);
    setTradeNotification(null);
    setPaused(false);
    setLogs([
      {
        id: logIdRef.current++,
        turn: 1,
        text: 'The Sovereign Exchange is open. Roll to acquire your first deed.',
      },
    ]);
    setScreen('playing');
    soundEngine.startAmbient();
    soundEngine.speak('The Sovereign Exchange is open.');
    sceneRef.current?.setTitleMode(false);
    sceneRef.current?.setCameraPreset('overview');
    setCameraPreset('overview');
    sceneRef.current?.syncPlayers(freshPlayers);
    sceneRef.current?.syncProperties(freshProps, freshPlayers);
  }, []);

  const handleResumeSavedMatch = useCallback(() => {
    const saved = loadSavedMatch();
    if (!saved) return;
    if (timerRef.current) window.clearTimeout(timerRef.current);
    lastAiTradeTurnRef.current = saved.turnNumber;
    pendingResumeAiTurnRef.current = false;

    const maxLogId = saved.logs.reduce((acc, item) => Math.max(acc, item.id), 0);
    logIdRef.current = maxLogId + 1;

    setMatchSettings(saved.matchSettings);
    setPlayers(saved.players);
    setProperties(saved.properties);
    setCurrentPlayerIndex(saved.currentPlayerIndex);
    const activePlayer = saved.players[saved.currentPlayerIndex];
    const safePhase: TurnPhase =
      saved.turnPhase === 'awaiting_roll' || saved.turnPhase === 'turn_end'
        ? saved.turnPhase
        : activePlayer?.isHuman
        ? 'awaiting_roll'
        : 'ai_thinking';
    setTurnPhase(safePhase);
    setTurnNumber(saved.turnNumber);
    setMarketPhaseId(saved.marketPhaseId);
    setClearingPool(saved.clearingPool);
    setLastDice(saved.lastDice);
    setActiveMarketCard(null);
    setAuction(null);
    setNetWorthHistory(
      saved.netWorthHistory?.length
        ? saved.netWorthHistory
        : [
            buildNetWorthSnapshot(
              saved.turnNumber,
              saved.players,
              saved.properties,
              saved.marketPhaseId
            ),
          ]
    );
    setWinnerInfo(null);
    setSelectedTileIndex(null);
    setShowPortfolio(false);
    setShowTrade(false);
    setShowSummary(false);
    setTradeInitialRivalId(undefined);
    setTradeHumanId(undefined);
    setIncomingProposal(null);
    setTradeNotification(null);
    setPaused(false);
    setLogs(saved.logs);
    setScreen('playing');
    soundEngine.startAmbient();
    sceneRef.current?.setTitleMode(false);
    sceneRef.current?.setMarketPhase(saved.marketPhaseId);
    sceneRef.current?.setCameraPreset('overview');
    setCameraPreset('overview');
    sceneRef.current?.syncPlayers(saved.players);
    sceneRef.current?.syncProperties(saved.properties, saved.players);
    if (activePlayer) {
      sceneRef.current?.setActivePlayer(activePlayer.id);
    }
  }, []);

  // Auto-save active match at clean turn checkpoints
  useEffect(() => {
    if (screen !== 'playing' || winnerInfo) return;
    if (
      turnPhase !== 'awaiting_roll' &&
      turnPhase !== 'turn_end' &&
      turnPhase !== 'ai_thinking'
    ) {
      return;
    }
    if (incomingProposal || auction || activeMarketCard) return;

    const payload: SavedMatchState = {
      matchSettings,
      players,
      properties,
      currentPlayerIndex,
      turnPhase,
      turnNumber,
      marketPhaseId,
      clearingPool,
      lastDice,
      logs: logs.slice(0, 25),
      netWorthHistory: netWorthHistory.slice(-40),
    };
    try {
      window.localStorage.setItem(SAVED_MATCH_KEY, JSON.stringify(payload));
      setSavedMatch(payload);
    } catch {
      // Ignore storage quota errors
    }
  }, [
    activeMarketCard,
    auction,
    clearingPool,
    currentPlayerIndex,
    incomingProposal,
    lastDice,
    logs,
    marketPhaseId,
    matchSettings,
    netWorthHistory,
    players,
    properties,
    screen,
    turnNumber,
    turnPhase,
    winnerInfo,
  ]);

  // Advance turn to next solvent player
  const advanceTurn = useCallback(
    (
      latestPlayers: Player[],
      latestProps: Record<number, PropertyState>,
      latestPhase: MarketPhaseId
    ) => {
      if (checkVictory(latestPlayers, latestProps, latestPhase)) return;

      let nextIdx = (currentPlayerIndex + 1) % latestPlayers.length;
      let loops = 0;
      while (latestPlayers[nextIdx].bankrupt && loops < latestPlayers.length) {
        nextIdx = (nextIdx + 1) % latestPlayers.length;
        loops++;
      }

      let nextTurn = turnNumber;
      let nextMarket = latestPhase;
      if (nextIdx <= currentPlayerIndex) {
        nextTurn += 1;
        setTurnNumber(nextTurn);
        // Every 4 full rounds, cycle economic phase automatically
        if (nextTurn % 4 === 1) {
          const curIdx = MARKET_CYCLE_ORDER.indexOf(latestPhase);
          nextMarket = MARKET_CYCLE_ORDER[(curIdx + 1) % MARKET_CYCLE_ORDER.length];
          setMarketPhaseId(nextMarket);
          addLog(
            `Economic cycle shifted to ${MARKET_PHASES[nextMarket].name}.`,
            nextTurn,
            MARKET_PHASES[nextMarket].accentHex
          );
        }
        setNetWorthHistory((prev) => [
          ...prev,
          buildNetWorthSnapshot(nextTurn, latestPlayers, latestProps, nextMarket),
        ]);
      }

      setCurrentPlayerIndex(nextIdx);
      const nextPlayer = latestPlayers[nextIdx];
      setTurnPhase(nextPlayer.isHuman ? 'awaiting_roll' : 'ai_thinking');
    },
    [addLog, checkVictory, currentPlayerIndex, turnNumber]
  );

  // Payment helper with liquidation & bankruptcy handling
  const applyPayment = useCallback(
    (
      debtorId: string,
      creditorId: string | null, // null = Clearing Pool
      amount: number,
      basePlayers: Player[],
      baseProps: Record<number, PropertyState>,
      phaseId: MarketPhaseId,
      reasonText: string
    ): {
      nextPlayers: Player[];
      nextProps: Record<number, PropertyState>;
      poolDelta: number;
    } => {
      const debtor = basePlayers.find((p) => p.id === debtorId)!;
      if (debtor.cash >= amount) {
        const nextPlayers = basePlayers.map((p) => {
          if (p.id === debtorId) return { ...p, cash: p.cash - amount };
          if (creditorId && p.id === creditorId) return { ...p, cash: p.cash + amount };
          return p;
        });
        soundEngine.playCashTransfer();
        addLog(reasonText, turnNumber, debtor.color);
        return {
          nextPlayers,
          nextProps: baseProps,
          poolDelta: creditorId ? 0 : amount,
        };
      }

      // Liquidate buildings & mortgage deeds
      const liq = liquidateForDebt(debtor, amount, baseProps, phaseId);
      let nextProps = liq.updatedProps;
      let poolDelta = 0;

      if (liq.survived) {
        const nextPlayers = basePlayers.map((p) => {
          if (p.id === debtorId) return { ...p, cash: liq.newCash - amount };
          if (creditorId && p.id === creditorId) return { ...p, cash: p.cash + amount };
          return p;
        });
        if (!creditorId) poolDelta = amount;
        soundEngine.playCashTransfer();
        addLog(
          `${debtor.name} liquidated assets to cover $${amount}.`,
          turnNumber,
          debtor.color
        );
        return { nextPlayers, nextProps, poolDelta };
      }

      // Bankruptcy!
      const paidAmount = Math.max(0, liq.newCash);
      const transferredProps: Record<number, PropertyState> = { ...nextProps };
      for (const prop of Object.values(transferredProps)) {
        if (prop.ownerId === debtorId) {
          transferredProps[prop.tileIndex] = creditorId
            ? { ...prop, ownerId: creditorId, level: 0 }
            : { ...prop, ownerId: null, level: 0, mortgaged: false };
        }
      }
      nextProps = transferredProps;
      if (!creditorId) poolDelta = paidAmount;

      const nextPlayers = basePlayers.map((p) => {
        if (p.id === debtorId) return { ...p, cash: 0, bankrupt: true };
        if (creditorId && p.id === creditorId) {
          return { ...p, cash: p.cash + paidAmount };
        }
        return p;
      });
      soundEngine.playAlert();
      addLog(`${debtor.name} declared bankruptcy!`, turnNumber, debtor.color);
      return { nextPlayers, nextProps, poolDelta };
    },
    [addLog, turnNumber]
  );

  // Start an auction for an unowned tile
  const initiateAuction = useCallback(
    (tileIndex: number, currentPlayers: Player[]) => {
      const tile = BOARD_TILES[tileIndex];
      const activePlayers = currentPlayers.filter((p) => !p.bankrupt);
      if (activePlayers.length === 0) return;

      const startBid = Math.max(20, Math.round((tile.price ?? 80) * 0.4));
      setAuction({
        tileIndex,
        currentBid: startBid,
        highestBidderId: null,
        passedPlayerIds: [],
        activeBidderId: activePlayers[0].id,
        minIncrement: 10,
      });
      setTurnPhase('auction');
      addLog(`Auction opened for ${tile.name} at $${startBid}.`, turnNumber);
    },
    [addLog, turnNumber]
  );

  // Resolve landing on a tile after token hops finish
  const resolveTileLanding = useCallback(
    (
      playerId: string,
      landedIndex: number,
      passedStart: boolean,
      curPlayers: Player[],
      curProps: Record<number, PropertyState>,
      curPhase: MarketPhaseId,
      curPool: number
    ) => {
      let workingPlayers = curPlayers;
      let workingProps = curProps;
      let workingPhase = curPhase;
      let workingPool = curPool;

      const actor = workingPlayers.find((p) => p.id === playerId)!;

      // Collect Charter Square pass stipend + interest yield
      if (passedStart) {
        const yieldBonus = Math.round(
          actor.cash * MARKET_PHASES[workingPhase].cashYieldRate
        );
        const totalStipend = 200 + yieldBonus;
        workingPlayers = workingPlayers.map((p) =>
          p.id === playerId ? { ...p, cash: p.cash + totalStipend } : p
        );
        soundEngine.playCashTransfer();
        addLog(
          `${actor.name} passed Charter Square (+$${totalStipend}).`,
          turnNumber,
          actor.color
        );
      }

      const tile = BOARD_TILES[landedIndex];
      setSelectedTileIndex(landedIndex);

      if (tile.kind === 'property' || tile.kind === 'transit') {
        const prop = workingProps[landedIndex];
        if (!prop.ownerId) {
          // Unowned
          if (actor.isHuman) {
            setPlayers(workingPlayers);
            setProperties(workingProps);
            setTurnPhase('landed_action');
            return;
          } else {
            // AI decision
            if (shouldAIBuyProperty(actor, landedIndex, workingProps, workingPhase)) {
              const price = tile.price ?? 0;
              workingPlayers = workingPlayers.map((p) =>
                p.id === actor.id ? { ...p, cash: p.cash - price } : p
              );
              workingProps = {
                ...workingProps,
                [landedIndex]: { ...prop, ownerId: actor.id },
              };
              soundEngine.playPurchase();
              addLog(
                `${actor.name} acquired ${tile.name} for $${price}.`,
                turnNumber,
                actor.color
              );
            } else {
              // AI declines -> opens auction!
              setPlayers(workingPlayers);
              setProperties(workingProps);
              initiateAuction(landedIndex, workingPlayers);
              return;
            }
          }
        } else if (prop.ownerId !== actor.id && !prop.mortgaged) {
          // Pay rent
          const rent = calculateRent(landedIndex, workingProps, workingPhase);
          const owner = workingPlayers.find((p) => p.id === prop.ownerId)!;
          const res = applyPayment(
            actor.id,
            owner.id,
            rent,
            workingPlayers,
            workingProps,
            workingPhase,
            `${actor.name} paid $${rent} rent to ${owner.name} at ${tile.name}.`
          );
          workingPlayers = res.nextPlayers;
          workingProps = res.nextProps;
          workingPool += res.poolDelta;
        }
      } else if (tile.kind === 'tax') {
        const tax = tile.taxAmount ?? 90;
        const res = applyPayment(
          actor.id,
          null,
          tax,
          workingPlayers,
          workingProps,
          workingPhase,
          `${actor.name} paid $${tax} ${tile.name} into Clearing Pool.`
        );
        workingPlayers = res.nextPlayers;
        workingProps = res.nextProps;
        workingPool += res.poolDelta;
      } else if (tile.kind === 'exchange') {
        if (workingPool > 0) {
          const payout = workingPool;
          workingPlayers = workingPlayers.map((p) =>
            p.id === actor.id ? { ...p, cash: p.cash + payout } : p
          );
          workingPool = 50; // Base reserve seed remains
          soundEngine.playPurchase();
          addLog(
            `${actor.name} claimed $${payout} from the Grand Exchange Pool!`,
            turnNumber,
            actor.color
          );
        }
      } else if (tile.kind === 'court') {
        if (actor.exemptionCards > 0) {
          workingPlayers = workingPlayers.map((p) =>
            p.id === actor.id ? { ...p, exemptionCards: p.exemptionCards - 1 } : p
          );
          addLog(
            `${actor.name} presented a Charter Exemption Seal at Foreclosure Court.`,
            turnNumber,
            actor.color
          );
        } else {
          workingPlayers = workingPlayers.map((p) =>
            p.id === actor.id
              ? { ...p, position: 6, detainedTurns: 1 }
              : p
          );
          soundEngine.playAlert();
          addLog(
            `${actor.name} was sent to Reserve Hold for 1 turn.`,
            turnNumber,
            actor.color
          );
        }
      } else if (tile.kind === 'market') {
        const card = MARKET_DECK[Math.floor(Math.random() * MARKET_DECK.length)];
        if (actor.isHuman) {
          setPlayers(workingPlayers);
          setProperties(workingProps);
          setClearingPool(workingPool);
          setActiveMarketCard(card);
          setTurnPhase('landed_action');
          return;
        } else {
          // Resolve card immediately for AI
          const cardRes = applyMarketCardEffect(
            card,
            actor.id,
            workingPlayers,
            workingProps,
            workingPhase,
            workingPool
          );
          workingPlayers = cardRes.nextPlayers;
          workingProps = cardRes.nextProps;
          workingPhase = cardRes.nextPhase;
          workingPool = cardRes.nextPool;
          addLog(`${actor.name} drew "${card.title}".`, turnNumber, actor.color);
        }
      }

      // AI development & proactive trade step at end of turn
      const updatedActor = workingPlayers.find((p) => p.id === actor.id);
      if (updatedActor && !updatedActor.isHuman && !updatedActor.bankrupt) {
        const dev = runAIDevelopmentStep(updatedActor, workingProps, workingPhase);
        if (dev.cashSpent > 0) {
          workingProps = dev.updatedProps;
          workingPlayers = workingPlayers.map((p) =>
            p.id === updatedActor.id ? { ...p, cash: p.cash - dev.cashSpent } : p
          );
          soundEngine.playBuild();
          if (dev.builtNames.length > 0) {
            addLog(
              `${updatedActor.name} developed ${dev.builtNames.join(', ')}.`,
              turnNumber,
              updatedActor.color
            );
          }
        }

        // Consider proactive bilateral trade proposal if match is still live
        const actorAfterDev = workingPlayers.find((p) => p.id === updatedActor.id);
        if (
          actorAfterDev &&
          turnNumber - lastAiTradeTurnRef.current >= 2 &&
          Math.random() < 0.45
        ) {
          const proposal = generateAITradeOffer(
            actorAfterDev,
            workingPlayers,
            workingProps,
            workingPhase
          );
          if (proposal) {
            const target = workingPlayers.find((p) => p.id === proposal.offer.toPlayerId);
            if (target && target.isHuman) {
              lastAiTradeTurnRef.current = turnNumber;
              setPlayers(workingPlayers);
              setProperties(workingProps);
              setMarketPhaseId(workingPhase);
              setClearingPool(workingPool);
              if (!checkVictory(workingPlayers, workingProps, workingPhase)) {
                setIncomingProposal(proposal);
                setTurnPhase('landed_action');
              }
              return;
            } else if (target && !target.isHuman) {
              const appraisal = evaluateTradeForAI(
                proposal.offer,
                workingPlayers,
                workingProps,
                workingPhase
              );
              if (appraisal.accepted) {
                lastAiTradeTurnRef.current = turnNumber;
                workingPlayers = workingPlayers.map((p) => {
                  if (p.id === actorAfterDev.id) {
                    return {
                      ...p,
                      cash: p.cash - proposal.offer.offerCash + proposal.offer.requestCash,
                    };
                  }
                  if (p.id === target.id) {
                    return {
                      ...p,
                      cash: p.cash + proposal.offer.offerCash - proposal.offer.requestCash,
                    };
                  }
                  return p;
                });
                const tradedProps = { ...workingProps };
                for (const idx of proposal.offer.offerTileIndices) {
                  tradedProps[idx] = { ...tradedProps[idx], ownerId: target.id };
                }
                for (const idx of proposal.offer.requestTileIndices) {
                  tradedProps[idx] = { ...tradedProps[idx], ownerId: actorAfterDev.id };
                }
                workingProps = tradedProps;
                soundEngine.playPurchase();
                addLog(
                  `Executed bilateral trade between ${actorAfterDev.name} and ${target.name}.`,
                  turnNumber,
                  actorAfterDev.color
                );
                setTradeNotification({
                  id: tradeToastIdRef.current++,
                  fromPlayerName: actorAfterDev.name,
                  fromPlayerColor: actorAfterDev.color,
                  toPlayerName: target.name,
                  toPlayerColor: target.color,
                  offerCash: proposal.offer.offerCash,
                  requestCash: proposal.offer.requestCash,
                  offerTileIndices: [...proposal.offer.offerTileIndices],
                  requestTileIndices: [...proposal.offer.requestTileIndices],
                });
              }
            }
          }
        }
      }

      setPlayers(workingPlayers);
      setProperties(workingProps);
      setMarketPhaseId(workingPhase);
      setClearingPool(workingPool);

      if (actor.isHuman) {
        if (!checkVictory(workingPlayers, workingProps, workingPhase)) {
          setTurnPhase('turn_end');
        }
      } else {
        advanceTurn(workingPlayers, workingProps, workingPhase);
      }
    },
    [addLog, advanceTurn, applyPayment, checkVictory, initiateAuction, turnNumber]
  );

  const applyMarketCardEffect = (
    card: MarketCard,
    actorId: string,
    basePlayers: Player[],
    baseProps: Record<number, PropertyState>,
    basePhase: MarketPhaseId,
    basePool: number
  ) => {
    let nextPlayers = basePlayers;
    let nextProps = baseProps;
    let nextPhase = basePhase;
    let nextPool = basePool;

    const actor = nextPlayers.find((p) => p.id === actorId)!;
    const eff = card.effect;

    if (eff.type === 'cash') {
      nextPlayers = nextPlayers.map((p) =>
        p.id === actorId ? { ...p, cash: p.cash + eff.amount } : p
      );
      soundEngine.playCashTransfer();
    } else if (eff.type === 'pool_grant') {
      const res = applyPayment(
        actorId,
        null,
        eff.amount,
        nextPlayers,
        nextProps,
        nextPhase,
        `${actor.name} paid $${eff.amount} under ${card.title}.`
      );
      nextPlayers = res.nextPlayers;
      nextProps = res.nextProps;
      nextPool += res.poolDelta;
    } else if (eff.type === 'market_shift') {
      nextPhase = eff.phase;
      soundEngine.playBuild();
    } else if (eff.type === 'dividend_all') {
      const count = Object.values(nextProps).filter((pr) => pr.ownerId === actorId).length;
      const gain = Math.max(40, count * eff.perProperty);
      nextPlayers = nextPlayers.map((p) =>
        p.id === actorId ? { ...p, cash: p.cash + gain } : p
      );
      soundEngine.playCashTransfer();
    } else if (eff.type === 'repairs') {
      let totalDue = 0;
      for (const pr of Object.values(nextProps)) {
        if (pr.ownerId === actorId) {
          if (pr.level === 4) totalDue += eff.perTower;
          else totalDue += pr.level * eff.perEstate;
        }
      }
      if (totalDue > 0) {
        const res = applyPayment(
          actorId,
          null,
          totalDue,
          nextPlayers,
          nextProps,
          nextPhase,
          `${actor.name} paid $${totalDue} in infrastructure assessments.`
        );
        nextPlayers = res.nextPlayers;
        nextProps = res.nextProps;
        nextPool += res.poolDelta;
      }
    } else if (eff.type === 'advance') {
      const target = eff.targetIndex;
      const passedStart = target < actor.position && target === 0;
      const bonus = target === 0 || passedStart ? 200 : 0;
      const poolClaim = target === 12 ? nextPool : 0;
      if (target === 12) nextPool = 50;
      nextPlayers = nextPlayers.map((p) =>
        p.id === actorId
          ? { ...p, position: target, cash: p.cash + bonus + poolClaim }
          : p
      );
      soundEngine.playPurchase();
    } else if (eff.type === 'exemption') {
      nextPlayers = nextPlayers.map((p) =>
        p.id === actorId ? { ...p, exemptionCards: p.exemptionCards + 1 } : p
      );
      soundEngine.playPurchase();
    }

    return { nextPlayers, nextProps, nextPhase, nextPool };
  };

  // Roll Dice (Human or AI)
  const executeRollForPlayer = useCallback(
    (
      playerIndex: number,
      curPlayers: Player[],
      curProps: Record<number, PropertyState>,
      curPhase: MarketPhaseId,
      curPool: number
    ) => {
      const actor = curPlayers[playerIndex];
      if (!actor || actor.bankrupt) return;

      // Detained check
      if (actor.detainedTurns > 0) {
        const updated = curPlayers.map((p) =>
          p.id === actor.id ? { ...p, detainedTurns: p.detainedTurns - 1 } : p
        );
        setPlayers(updated);
        addLog(`${actor.name} served their audit hold turn.`, turnNumber, actor.color);
        if (actor.isHuman) {
          setTurnPhase('turn_end');
        } else {
          advanceTurn(updated, curProps, curPhase);
        }
        return;
      }

      const d1 = 1 + Math.floor(Math.random() * 6);
      const d2 = 1 + Math.floor(Math.random() * 6);
      const total = d1 + d2;
      setLastDice([d1, d2]);
      setTurnPhase('rolling');
      soundEngine.playDiceRoll();

      const steps: number[] = [];
      let passedStart = false;
      for (let s = 1; s <= total; s++) {
        const nextTile = (actor.position + s) % 24;
        if (nextTile === 0) passedStart = true;
        steps.push(nextTile);
      }
      const landedIndex = steps[steps.length - 1];

      sceneRef.current?.rollDiceVisual(d1, d2, () => {
        setTurnPhase('moving');
        const movedPlayers = curPlayers.map((p) =>
          p.id === actor.id ? { ...p, position: landedIndex } : p
        );
        sceneRef.current?.animateTokenSteps(
          actor.id,
          steps,
          (stepIdx) => soundEngine.playHop(stepIdx),
          () => {
            resolveTileLanding(
              actor.id,
              landedIndex,
              passedStart,
              movedPlayers,
              curProps,
              curPhase,
              curPool
            );
          }
        );
      });
    },
    [addLog, advanceTurn, resolveTileLanding, turnNumber]
  );

  // Trigger AI turn automatically when turnPhase === 'ai_thinking'
  useEffect(() => {
    if (screen !== 'playing' || paused || turnPhase !== 'ai_thinking') return;
    const actor = players[currentPlayerIndex];
    if (!actor || actor.isHuman || actor.bankrupt) return;

    timerRef.current = window.setTimeout(() => {
      executeRollForPlayer(
        currentPlayerIndex,
        players,
        properties,
        marketPhaseId,
        clearingPool
      );
    }, 650);

    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [
    clearingPool,
    currentPlayerIndex,
    executeRollForPlayer,
    marketPhaseId,
    paused,
    players,
    properties,
    screen,
    turnPhase,
  ]);

  // Trigger AI auction bidding automatically
  useEffect(() => {
    if (screen !== 'playing' || paused || turnPhase !== 'auction' || !auction) return;
    const bidder = players.find((p) => p.id === auction.activeBidderId);
    if (!bidder || bidder.isHuman) return;

    timerRef.current = window.setTimeout(() => {
      const maxBid = getAIMaxAuctionBid(
        bidder,
        auction.tileIndex,
        properties,
        marketPhaseId
      );
      const nextBid = auction.currentBid + auction.minIncrement;
      if (
        bidder.id !== auction.highestBidderId &&
        nextBid <= maxBid &&
        bidder.cash >= nextBid
      ) {
        handleAuctionBid(bidder.id, nextBid);
      } else {
        handleAuctionPass(bidder.id);
      }
    }, 550);

    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auction, paused, screen, turnPhase]);

  const finishAuction = useCallback(
    (finalAuction: AuctionState) => {
      const tile = BOARD_TILES[finalAuction.tileIndex];
      let nextPlayers = players;
      let nextProps = properties;

      if (finalAuction.highestBidderId) {
        const winner = players.find((p) => p.id === finalAuction.highestBidderId)!;
        nextPlayers = players.map((p) =>
          p.id === winner.id ? { ...p, cash: p.cash - finalAuction.currentBid } : p
        );
        nextProps = {
          ...properties,
          [finalAuction.tileIndex]: {
            ...properties[finalAuction.tileIndex],
            ownerId: winner.id,
          },
        };
        soundEngine.playGavel();
        addLog(
          `${winner.name} won ${tile.name} at auction for $${finalAuction.currentBid}.`,
          turnNumber,
          winner.color
        );
      } else {
        addLog(`Auction closed with no bids for ${tile.name}.`, turnNumber);
      }

      setAuction(null);
      setPlayers(nextPlayers);
      setProperties(nextProps);

      const curActor = nextPlayers[currentPlayerIndex];
      if (curActor.isHuman) {
        setTurnPhase('turn_end');
      } else {
        advanceTurn(nextPlayers, nextProps, marketPhaseId);
      }
    },
    [addLog, advanceTurn, currentPlayerIndex, marketPhaseId, players, properties, turnNumber]
  );

  const getNextAuctionBidder = (
    passedIds: string[],
    currentId: string
  ): string | null => {
    const active = players.filter((p) => !p.bankrupt && !passedIds.includes(p.id));
    if (active.length === 0) return null;
    const idx = active.findIndex((p) => p.id === currentId);
    return active[(idx + 1) % active.length].id;
  };

  const handleAuctionBid = (playerId: string, amount: number) => {
    if (!auction) return;
    soundEngine.playCashTransfer();
    const activeNonPassed = players.filter(
      (p) => !p.bankrupt && !auction.passedPlayerIds.includes(p.id)
    );
    if (activeNonPassed.length <= 1) {
      finishAuction({
        ...auction,
        currentBid: amount,
        highestBidderId: playerId,
      });
      return;
    }

    const nextBidder = getNextAuctionBidder(auction.passedPlayerIds, playerId);
    setAuction({
      ...auction,
      currentBid: amount,
      highestBidderId: playerId,
      activeBidderId: nextBidder || playerId,
    });
  };

  const handleAuctionPass = (playerId: string) => {
    if (!auction) return;
    const nextPassed = [...auction.passedPlayerIds, playerId];
    const remaining = players.filter(
      (p) => !p.bankrupt && !nextPassed.includes(p.id)
    );

    if (
      remaining.length === 0 ||
      (remaining.length === 1 && auction.highestBidderId === remaining[0].id)
    ) {
      finishAuction({
        ...auction,
        passedPlayerIds: nextPassed,
      });
      return;
    }

    const nextBidder = getNextAuctionBidder(nextPassed, playerId);
    if (!nextBidder) {
      finishAuction({
        ...auction,
        passedPlayerIds: nextPassed,
      });
      return;
    }

    setAuction({
      ...auction,
      passedPlayerIds: nextPassed,
      activeBidderId: nextBidder,
    });
  };

  // Human action handlers
  const handleHumanBuy = (tileIndex: number) => {
    const human = players[currentPlayerIndex];
    const tile = BOARD_TILES[tileIndex];
    const prop = properties[tileIndex];
    if (!human?.isHuman || !tile?.price || !prop || prop.ownerId !== null) return;
    if (human.cash < tile.price) return;

    const nextPlayers = players.map((p) =>
      p.id === human.id ? { ...p, cash: p.cash - tile.price! } : p
    );
    const nextProps = {
      ...properties,
      [tileIndex]: { ...prop, ownerId: human.id },
    };
    soundEngine.playPurchase();
    addLog(`${human.name} acquired ${tile.name} for $${tile.price}.`, turnNumber, human.color);
    setPlayers(nextPlayers);
    setProperties(nextProps);

    if (!checkVictory(nextPlayers, nextProps, marketPhaseId)) {
      setTurnPhase('turn_end');
    }
  };

  const handleAcknowledgeCard = () => {
    if (!activeMarketCard) return;
    const human = players[currentPlayerIndex];
    const res = applyMarketCardEffect(
      activeMarketCard,
      human.id,
      players,
      properties,
      marketPhaseId,
      clearingPool
    );
    addLog(`Market Dispatch: ${activeMarketCard.title}.`, turnNumber, human.color);
    setActiveMarketCard(null);
    setPlayers(res.nextPlayers);
    setProperties(res.nextProps);
    setMarketPhaseId(res.nextPhase);
    setClearingPool(res.nextPool);

    if (!checkVictory(res.nextPlayers, res.nextProps, res.nextPhase)) {
      setTurnPhase('turn_end');
    }
  };

  const getActiveHuman = useCallback((): Player | undefined => {
    const cur = players[currentPlayerIndex];
    if (cur?.isHuman && !cur.bankrupt) return cur;
    return players.find((p) => p.isHuman && !p.bankrupt);
  }, [currentPlayerIndex, players]);

  const handleBuildOnTile = (tileIndex: number) => {
    const human = getActiveHuman();
    if (!human) return;
    const check = canBuildOnTile(
      human.id,
      tileIndex,
      properties,
      human.cash,
      marketPhaseId
    );
    if (!check.allowed) return;

    const nextPlayers = players.map((p) =>
      p.id === human.id ? { ...p, cash: p.cash - check.cost } : p
    );
    const nextProps = {
      ...properties,
      [tileIndex]: { ...properties[tileIndex], level: properties[tileIndex].level + 1 },
    };
    soundEngine.playBuild();
    addLog(
      `${human.name} constructed upgrade on ${BOARD_TILES[tileIndex].name} (-$${check.cost}).`,
      turnNumber,
      human.color
    );
    setPlayers(nextPlayers);
    setProperties(nextProps);
  };

  const handleSellBuilding = (tileIndex: number) => {
    const human = getActiveHuman();
    const prop = properties[tileIndex];
    if (!human || !prop || prop.ownerId !== human.id || prop.level <= 0) return;
    const refund = Math.round(getEffectiveBuildCost(tileIndex, marketPhaseId) * 0.5);
    setPlayers((prev) =>
      prev.map((p) => (p.id === human.id ? { ...p, cash: p.cash + refund } : p))
    );
    setProperties((prev) => ({
      ...prev,
      [tileIndex]: { ...prev[tileIndex], level: prev[tileIndex].level - 1 },
    }));
    soundEngine.playCashTransfer();
    addLog(
      `${human.name} sold building on ${BOARD_TILES[tileIndex].name} (+$${refund}).`,
      turnNumber,
      human.color
    );
  };

  const handleToggleMortgage = (tileIndex: number) => {
    const human = getActiveHuman();
    const prop = properties[tileIndex];
    if (!human || !prop || prop.ownerId !== human.id || prop.level > 0) return;

    if (prop.mortgaged) {
      const cost = getRedeemCost(tileIndex);
      if (human.cash < cost) return;
      setPlayers((prev) =>
        prev.map((p) => (p.id === human.id ? { ...p, cash: p.cash - cost } : p))
      );
      setProperties((prev) => ({
        ...prev,
        [tileIndex]: { ...prev[tileIndex], mortgaged: false },
      }));
      soundEngine.playCashTransfer();
      addLog(`Redeemed ${BOARD_TILES[tileIndex].name} (-$${cost}).`, turnNumber, human.color);
    } else {
      const gain = getMortgageValue(tileIndex);
      setPlayers((prev) =>
        prev.map((p) => (p.id === human.id ? { ...p, cash: p.cash + gain } : p))
      );
      setProperties((prev) => ({
        ...prev,
        [tileIndex]: { ...prev[tileIndex], mortgaged: true },
      }));
      soundEngine.playCashTransfer();
      addLog(`Mortgaged ${BOARD_TILES[tileIndex].name} (+$${gain}).`, turnNumber, human.color);
    }
  };

  const executeTradeOffer = (offer: TradeOffer) => {
    const fromP = players.find((p) => p.id === offer.fromPlayerId);
    const toP = players.find((p) => p.id === offer.toPlayerId);
    if (!fromP || !toP) return null;

    const nextPlayers = players.map((p) => {
      if (p.id === fromP.id) {
        return { ...p, cash: p.cash - offer.offerCash + offer.requestCash };
      }
      if (p.id === toP.id) {
        return { ...p, cash: p.cash + offer.offerCash - offer.requestCash };
      }
      return p;
    });

    const nextProps = { ...properties };
    for (const idx of offer.offerTileIndices) {
      nextProps[idx] = { ...nextProps[idx], ownerId: toP.id };
    }
    for (const idx of offer.requestTileIndices) {
      nextProps[idx] = { ...nextProps[idx], ownerId: fromP.id };
    }

    soundEngine.playPurchase();
    soundEngine.speak(`Trade executed between ${fromP.name} and ${toP.name}.`);
    addLog(
      `Executed bilateral trade between ${fromP.name} and ${toP.name}.`,
      turnNumber,
      fromP.color
    );
    setPlayers(nextPlayers);
    setProperties(nextProps);
    setTradeNotification({
      id: tradeToastIdRef.current++,
      fromPlayerName: fromP.name,
      fromPlayerColor: fromP.color,
      toPlayerName: toP.name,
      toPlayerColor: toP.color,
      offerCash: offer.offerCash,
      requestCash: offer.requestCash,
      offerTileIndices: [...offer.offerTileIndices],
      requestTileIndices: [...offer.requestTileIndices],
    });
    const won = checkVictory(nextPlayers, nextProps, marketPhaseId);
    return { nextPlayers, nextProps, won };
  };

  const handleExecuteTrade = (offer: TradeOffer) => {
    const res = executeTradeOffer(offer);
    setShowTrade(false);
    setTradeInitialRivalId(undefined);
    setTradeHumanId(undefined);
    if (res && !res.won && pendingResumeAiTurnRef.current) {
      pendingResumeAiTurnRef.current = false;
      advanceTurn(res.nextPlayers, res.nextProps, marketPhaseId);
    }
  };

  const handleAcceptIncomingProposal = () => {
    if (!incomingProposal) return;
    const res = executeTradeOffer(incomingProposal.offer);
    setIncomingProposal(null);
    if (res && !res.won) {
      advanceTurn(res.nextPlayers, res.nextProps, marketPhaseId);
    }
  };

  const handleCounterIncomingProposal = () => {
    if (!incomingProposal) return;
    const { fromPlayerId, toPlayerId } = incomingProposal.offer;
    setIncomingProposal(null);
    pendingResumeAiTurnRef.current = true;
    setTradeHumanId(toPlayerId);
    setTradeInitialRivalId(fromPlayerId);
    setShowTrade(true);
  };

  const handleDeclineIncomingProposal = () => {
    if (!incomingProposal) return;
    const fromP = players.find((p) => p.id === incomingProposal.offer.fromPlayerId);
    const toP = players.find((p) => p.id === incomingProposal.offer.toPlayerId);
    if (fromP && toP) {
      addLog(
        `${toP.name} declined trade proposal from ${fromP.name}.`,
        turnNumber,
        toP.color
      );
    }
    setIncomingProposal(null);
    advanceTurn(players, properties, marketPhaseId);
  };

  const handleCloseTradeModal = () => {
    setShowTrade(false);
    setTradeInitialRivalId(undefined);
    setTradeHumanId(undefined);
    if (pendingResumeAiTurnRef.current) {
      pendingResumeAiTurnRef.current = false;
      advanceTurn(players, properties, marketPhaseId);
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const handleChangeVolume = (category: AudioCategory, value: number) => {
    soundEngine.setCategoryVolume(category, value);
    setAudioVolumes(soundEngine.getVolumes());
  };

  const handleCameraPreset = (preset: CameraPreset) => {
    setCameraPreset(preset);
    sceneRef.current?.setCameraPreset(preset);
  };

  // Keyboard shortcuts during play
  useEffect(() => {
    if (screen !== 'playing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showTrade) handleCloseTradeModal();
        else if (showPortfolio) setShowPortfolio(false);
        else if (showSummary) setShowSummary(false);
        else if (turnPhase !== 'game_over' && !incomingProposal) setPaused((p) => !p);
      } else if (e.key.toLowerCase() === 'h' && !showTrade && !showPortfolio && !showSummary) {
        setDockCollapsed((c) => !c);
      } else if (e.key === ' ' && !paused && !showTrade && !showPortfolio && !showSummary && !incomingProposal) {
        const cur = players[currentPlayerIndex];
        if (cur?.isHuman && turnPhase === 'awaiting_roll') {
          e.preventDefault();
          executeRollForPlayer(
            currentPlayerIndex,
            players,
            properties,
            marketPhaseId,
            clearingPool
          );
        } else if (cur?.isHuman && turnPhase === 'turn_end') {
          e.preventDefault();
          advanceTurn(players, properties, marketPhaseId);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    advanceTurn,
    clearingPool,
    currentPlayerIndex,
    executeRollForPlayer,
    incomingProposal,
    marketPhaseId,
    paused,
    players,
    properties,
    screen,
    showPortfolio,
    showSummary,
    showTrade,
    turnPhase,
  ]);

  const humanPlayer = getActiveHuman();
  const tradeModalPlayer =
    (tradeHumanId ? players.find((p) => p.id === tradeHumanId && !p.bankrupt) : undefined) ||
    humanPlayer;
  const canHumanManageAssets =
    !paused &&
    !auction &&
    !incomingProposal &&
    players[currentPlayerIndex]?.isHuman === true &&
    (turnPhase === 'awaiting_roll' ||
      turnPhase === 'turn_end' ||
      turnPhase === 'landed_action');

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0b0f16]">
      {/* Isolated WebGL Canvas Container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* Context Lost Safe Fallback */}
      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0f16]/95 p-6 text-center">
          <div className="max-w-sm bg-[#141a24] border border-[#d4a84f]/40 rounded-xl p-6">
            <h2 className="font-display text-xl font-bold text-[#f3efe6] mb-2">
              3D Graphics Context Suspended
            </h2>
            <p className="text-xs text-[#cfc6b4]">
              Waiting for WebGL restoration. Reload the page if graphics remain paused.
            </p>
          </div>
        </div>
      )}

      {screen === 'title' && (
        <TitleScreen
          settings={matchSettings}
          hasSavedMatch={savedMatch !== null}
          savedMatchTurn={savedMatch?.turnNumber ?? null}
          onChangeSettings={(nextSettings) => {
            setMatchSettings(nextSettings);
            const previewPlayers = createPlayers(nextSettings);
            setPlayers(previewPlayers);
            sceneRef.current?.syncPlayers(previewPlayers);
          }}
          onStart={() => startNewMatch(matchSettings)}
          onResumeSaved={handleResumeSavedMatch}
          muted={muted}
          onToggleMute={handleToggleMute}
        />
      )}

      {screen === 'playing' && (
        <>
          <GameHUD
            players={players}
            currentPlayerIndex={currentPlayerIndex}
            properties={properties}
            marketPhaseId={marketPhaseId}
            clearingPool={clearingPool}
            turnNumber={turnNumber}
            turnPhase={turnPhase}
            lastDice={lastDice}
            selectedTileIndex={selectedTileIndex}
            activeMarketCard={activeMarketCard}
            cameraPreset={cameraPreset}
            dockCollapsed={dockCollapsed}
            muted={muted}
            recentLogs={logs}
            onToggleDock={() => setDockCollapsed((c) => !c)}
            onChangeCamera={handleCameraPreset}
            onRollDice={() =>
              executeRollForPlayer(
                currentPlayerIndex,
                players,
                properties,
                marketPhaseId,
                clearingPool
              )
            }
            onEndTurn={() => advanceTurn(players, properties, marketPhaseId)}
            onBuyProperty={handleHumanBuy}
            onDeclineToAuction={(idx) => initiateAuction(idx, players)}
            onAcknowledgeCard={handleAcknowledgeCard}
            onBuildOnTile={handleBuildOnTile}
            onOpenPortfolio={() => setShowPortfolio(true)}
            onOpenTrade={() => {
              setTradeInitialRivalId(undefined);
              setTradeHumanId(undefined);
              setShowTrade(true);
            }}
            onOpenSummary={() => setShowSummary(true)}
            onSelectTile={(idx) => setSelectedTileIndex(idx)}
            onToggleMute={handleToggleMute}
            onPause={() => setPaused(true)}
          />

          <TradeToast
            trade={tradeNotification}
            onDismiss={() => setTradeNotification(null)}
          />

          {showPortfolio && humanPlayer && (
            <PortfolioModal
              humanPlayer={humanPlayer}
              properties={properties}
              marketPhaseId={marketPhaseId}
              canAct={canHumanManageAssets}
              onBuild={handleBuildOnTile}
              onSellBuilding={handleSellBuilding}
              onToggleMortgage={handleToggleMortgage}
              onClose={() => setShowPortfolio(false)}
            />
          )}

          {showSummary && (
            <MatchSummaryModal
              players={players}
              currentPlayerIndex={currentPlayerIndex}
              properties={properties}
              marketPhaseId={marketPhaseId}
              clearingPool={clearingPool}
              turnNumber={turnNumber}
              onClose={() => setShowSummary(false)}
            />
          )}

          {showTrade && tradeModalPlayer && !tradeModalPlayer.bankrupt && (
            <TradeModal
              humanPlayer={tradeModalPlayer}
              players={players}
              properties={properties}
              marketPhaseId={marketPhaseId}
              initialRivalId={tradeInitialRivalId}
              onExecuteTrade={handleExecuteTrade}
              onClose={handleCloseTradeModal}
            />
          )}

          {incomingProposal && (
            <IncomingTradeModal
              proposal={incomingProposal}
              players={players}
              onAccept={handleAcceptIncomingProposal}
              onCounter={handleCounterIncomingProposal}
              onDecline={handleDeclineIncomingProposal}
            />
          )}

          {auction && turnPhase === 'auction' && (
            <AuctionModal
              auction={auction}
              players={players}
              onBid={handleAuctionBid}
              onPass={handleAuctionPass}
            />
          )}

          {paused && (
            <PauseModal
              volumes={audioVolumes}
              muted={muted}
              onChangeVolume={handleChangeVolume}
              onTestCategory={(cat) => soundEngine.previewCategory(cat)}
              onToggleMute={handleToggleMute}
              onResume={() => setPaused(false)}
              onRestart={() => startNewMatch(matchSettings)}
              onExitToTitle={() => {
                setPaused(false);
                soundEngine.stopAmbient();
                setScreen('title');
                sceneRef.current?.setTitleMode(true);
              }}
            />
          )}

          {winnerInfo && turnPhase === 'game_over' && (
            <GameOverModal
              winner={winnerInfo.winner}
              players={players}
              properties={properties}
              marketPhaseId={marketPhaseId}
              netWorthHistory={netWorthHistory}
              reason={winnerInfo.reason}
              onPlayAgain={() => startNewMatch(matchSettings)}
              onExitToTitle={() => {
                setWinnerInfo(null);
                soundEngine.stopAmbient();
                setScreen('title');
                sceneRef.current?.setTitleMode(true);
              }}
            />
          )}
        </>
      )}
    </main>
  );
}

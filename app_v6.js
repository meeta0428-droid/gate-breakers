import { Character, calculateDamageFromCards, calculateDefenseFromCards, executeCardEffects, triggerHook } from './game_logic_v9.js?v=462';
import { exportDeckToCcfoliaZip } from './ccfolia_export.js?v=462';

let cardPool = [];
let player = null;
let enemyHp = 100;
let selectedCardsForDeck = [];

const SAVE_KEY = 'gatebreakers_decks';
const MAX_SLOTS = 10;

// UI Elements
const els = {
    // Screens
    deckBuilderScreen: document.getElementById('deck-builder-screen'),
    battleScreen: document.getElementById('battle-screen'),
    
    // Deck Builder
    builderCost: document.getElementById('builder-cost'),
    builderMaxCost: document.getElementById('builder-max-cost'),
    selectedCount: document.getElementById('selected-count'),
    selectedDeckList: document.getElementById('selected-deck-list'),
    cardPoolList: document.getElementById('card-pool-list'),
    btnStartBattle: document.getElementById('btn-start-battle'),
    btnExportDeck: document.getElementById('btn-export-deck'),
    btnExportCcfoliaZip: document.getElementById('btn-export-ccfolia-zip'),
    btnSaveDeck: document.getElementById('btn-save-deck'),
    btnLoadDeck: document.getElementById('btn-load-deck'),

    // Battle
    log: document.getElementById('battle-log'),
    enemyHp: document.getElementById('enemy-hp-val'),
    statBody: document.getElementById('stat-body'),
    statInt: document.getElementById('stat-int'),
    statMen: document.getElementById('stat-men'),
    statInit: document.getElementById('stat-init'),
    passiveArea: document.getElementById('passive-area'),
    summonArea: document.getElementById('summon-area'),
    maxHandSizeDisplay: document.getElementById('max-hand-size'),
    deckCount: document.getElementById('deck-count'),
    discardCount: document.getElementById('discard-count'),
    voidCount: document.getElementById('void-count'),
    handContainer: document.getElementById('hand-container'),
    psychometryArea: document.getElementById('psychometry-area'),
    psychometryContainer: document.getElementById('psychometry-container'),
    
    // Buttons
    btnDraw: document.getElementById('btn-draw'),
    btnDiscardView: document.getElementById('btn-discard-view'),
    btnVoidView: document.getElementById('btn-void-view'),
    btnUndo: document.getElementById('btn-undo'),
    btnRefresh: document.getElementById('btn-refresh'),
    btnAttack: document.getElementById('btn-attack'),
    btnSummonOnly: document.getElementById('btn-summon-only'),
    btnReact: document.getElementById('btn-react'),
    incomingDmg: document.getElementById('incoming-dmg'),
    chkIgnoreDef: document.getElementById('chk-ignore-def'),
    chkAttackFromOpen: document.getElementById('chk-attack-from-open'),
    chkMultiAttack: document.getElementById('chk-multi-attack'),
    chkEnemyNoReact: document.getElementById('chk-enemy-no-react'),
    chkEnemyOpen: document.getElementById('chk-enemy-open'),
    
    // Navigation
    btnDeckToChara: document.getElementById('btn-deck-to-chara'),
    btnBattleToChara: document.getElementById('btn-battle-to-chara'),
    btnCopyHand: document.getElementById('btn-copy-hand'),
    btnShareStatus: document.getElementById('btn-share-status'),
    btnToggleMode: document.getElementById('btn-toggle-mode'),
    btnOpenDiscordModal: document.getElementById('btn-open-discord-modal'),
    discordModal: document.getElementById('discord-modal'),
    discordWebhookUrl: document.getElementById('discord-webhook-url'),
    btnSaveDiscord: document.getElementById('btn-save-discord'),
    btnCloseDiscordModal: document.getElementById('btn-close-discord-modal'),
    attackConfirmModal: document.getElementById('attack-confirm-modal'),
    attackConfirmList: document.getElementById('attack-confirm-list'),
    btnConfirmAttackFinal: document.getElementById('btn-confirm-attack-final'),
    btnCancelAttackConfirm: document.getElementById('btn-cancel-attack-confirm'),
    btnPrintDeck: document.getElementById('btn-print-deck'),
    printArea: document.getElementById('print-area'),

    // Modals
    modal: document.getElementById('card-modal'),
    mTitle: document.getElementById('modal-title'),
    mCat: document.getElementById('modal-category'),
    mCost: document.getElementById('modal-cost'),
    mStr: document.getElementById('modal-str'),
    mDesc: document.getElementById('modal-desc'),
    btnUseCard: document.getElementById('btn-use-card'),
    btnTriggerPassive: document.getElementById('btn-trigger-passive'),
    btnSetCard: document.getElementById('btn-set-card'),
    btnCloseModal: document.getElementById('btn-close-modal'),
    
    normalActions: document.getElementById('normal-actions'),
    comboActions: document.getElementById('combo-actions'),
    btnComboLeft: document.getElementById('btn-combo-left'),
    btnComboReturn: document.getElementById('btn-combo-return'),
    btnComboRight: document.getElementById('btn-combo-right'),
    btnComboUseEffect: document.getElementById('btn-combo-use-effect'),
    btnComboClose: document.getElementById('btn-combo-close'),
    
    discardModal: document.getElementById('discard-modal'),
    discardList: document.getElementById('discard-list'),
    btnCloseDiscard: document.getElementById('btn-close-discard'),
    
    saveModal: document.getElementById('save-modal'),
    saveSlotList: document.getElementById('save-slot-list'),
    btnCloseSave: document.getElementById('btn-close-save'),
    
    loadModal: document.getElementById('load-modal'),
    loadSlotList: document.getElementById('load-slot-list'),
    btnCloseLoad: document.getElementById('btn-close-load'),
    
    damageModal: document.getElementById('damage-modal'),
    remainingDmgDisplay: document.getElementById('remaining-dmg-display'),
    dmgHandList: document.getElementById('dmg-hand-list'),
    dmgDiscardList: document.getElementById('dmg-discard-list'),
    dmgSummonList: document.getElementById('dmg-summon-list'),
    dmgPassiveList: document.getElementById('dmg-passive-list'),
    
    zeroStatModal: document.getElementById('zero-stat-modal'),
    zeroDiscardList: document.getElementById('zero-discard-list'),
    zeroVoidList: document.getElementById('zero-void-list'),
    btnSkipZeroRecovery: document.getElementById('btn-skip-zero-recovery')
};

let selectedCardIndex = null;
let rawCardData = [];
const DEFAULT_TRIAL_JOBS = ['戦士', '魔弾銃士', '召喚士', '汎用', 'NPC'];
const EXPANSION_MECHA_JOBS = ['機動騎兵', '重機兵', '機工士'];
let currentCombo = [];
let isGeneralMode = false;

// 一手戻る（Undo）用の履歴管理
const MAX_UNDO_HISTORY = 30;
let undoHistory = [];
let isRestoringUndo = false;

function captureBattleState() {
    if (!player || !player.deck) return null;
    // currentCombo内のカードが捨札と同じオブジェクト参照を持つ場合はインデックスで紐づける
    const comboEntries = currentCombo.map(c => {
        const discardIdx = player.deck.discard.indexOf(c);
        if (discardIdx > -1) {
            return { fromDiscardIdx: discardIdx };
        }
        return { fromDiscardIdx: -1, card: JSON.parse(JSON.stringify(c)) };
    });

    return {
        enemyHp,
        initiativeModifier: player.initiativeModifier || 0,
        isDead: !!player.isDead,
        _boostedUsed: !!player._boostedUsed,
        _hasAttackedThisBattle: !!player._hasAttackedThisBattle,
        _scrapRecycleCount: player._scrapRecycleCount || 0,
        _ninjaInitialDrawDone: !!player._ninjaInitialDrawDone,
        _undeadUsed: !!player._undeadUsed,
        _alchemistUsed: !!player._alchemistUsed,
        stats: {
            body: { maxVal: player.stats.body.maxVal, currentVal: player.stats.body.currentVal, spent: player.stats.body.spent },
            int: { maxVal: player.stats.int.maxVal, currentVal: player.stats.int.currentVal, spent: player.stats.int.spent },
            men: { maxVal: player.stats.men.maxVal, currentVal: player.stats.men.currentVal, spent: player.stats.men.spent }
        },
        deck: {
            mountain: JSON.parse(JSON.stringify(player.deck.mountain)),
            hand: JSON.parse(JSON.stringify(player.deck.hand)),
            discard: JSON.parse(JSON.stringify(player.deck.discard)),
            void: JSON.parse(JSON.stringify(player.deck.void)),
            passives: JSON.parse(JSON.stringify(player.deck.passives)),
            summons: JSON.parse(JSON.stringify(player.deck.summons)),
            hasRefreshed: !!player.deck.hasRefreshed,
            hasUsedCyomancer: !!player.deck.hasUsedCyomancer,
            hasUsedKyoudousensen: !!player.deck.hasUsedKyoudousensen
        },
        comboEntries
    };
}

function isModalInProgress() {
    const modalIds = ['attack-confirm-modal', 'reaction-modal', 'damage-modal', 'discard-modal', 'zero-stat-modal', 'kazeyomi-modal', 'heal-stat-modal', 'select-discard-modal'];
    return modalIds.some(id => {
        const el = document.getElementById(id);
        return el && !el.classList.contains('hidden');
    });
}

function updateUndoButtonUI() {
    if (!els.btnUndo) return;
    const canUndo = undoHistory.length > 1;
    els.btnUndo.disabled = !canUndo;
    els.btnUndo.style.opacity = canUndo ? '1' : '0.5';
}

function recordUndoStateIfChanged() {
    if (isRestoringUndo) return;
    if (!els.battleScreen || els.battleScreen.classList.contains('hidden')) return;
    if (isModalInProgress()) return;

    const snapshot = captureBattleState();
    if (!snapshot) return;
    const serialized = JSON.stringify(snapshot);
    if (undoHistory.length > 0 && undoHistory[undoHistory.length - 1] === serialized) {
        return;
    }
    undoHistory.push(serialized);
    if (undoHistory.length > MAX_UNDO_HISTORY) {
        undoHistory.shift();
    }
    updateUndoButtonUI();
}

function restoreBattleState(serialized) {
    const s = JSON.parse(serialized);
    enemyHp = s.enemyHp;
    player.initiativeModifier = s.initiativeModifier;
    player.isDead = s.isDead;
    player._boostedUsed = s._boostedUsed;
    player._hasAttackedThisBattle = s._hasAttackedThisBattle;
    player._scrapRecycleCount = s._scrapRecycleCount;
    player._ninjaInitialDrawDone = s._ninjaInitialDrawDone;
    player._undeadUsed = s._undeadUsed;
    player._alchemistUsed = s._alchemistUsed;

    for (const key of ['body', 'int', 'men']) {
        player.stats[key].maxVal = s.stats[key].maxVal;
        player.stats[key].currentVal = s.stats[key].currentVal;
        player.stats[key].spent = s.stats[key].spent;
    }

    player.deck.mountain = s.deck.mountain;
    player.deck.hand = s.deck.hand;
    player.deck.discard = s.deck.discard;
    player.deck.void = s.deck.void;
    player.deck.passives = s.deck.passives;
    player.deck.summons = s.deck.summons;
    player.deck.hasRefreshed = s.deck.hasRefreshed;
    player.deck.hasUsedCyomancer = s.deck.hasUsedCyomancer;
    player.deck.hasUsedKyoudousensen = s.deck.hasUsedKyoudousensen;

    currentCombo = s.comboEntries.map(entry => {
        if (entry.fromDiscardIdx > -1 && player.deck.discard[entry.fromDiscardIdx]) {
            return player.deck.discard[entry.fromDiscardIdx];
        }
        return entry.card;
    });
}

function sendDiscordWebhook(msgHtml) {
    const webhookUrl = localStorage.getItem('discordWebhookUrl');
    if (!webhookUrl) return;

    // HTMLタグを取り除いてプレーンテキストに（簡易的）
    let plainMsg = msgHtml.replace(/<br\s*\/?>/ig, '\n');
    plainMsg = plainMsg.replace(/<\/?[^>]+(>|$)/g, "");
    
    // 文字実体参照の戻し（必要最低限）
    plainMsg = plainMsg.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

    const payload = {
        content: plainMsg
    };

    fetch(webhookUrl, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
    }).catch(e => console.error("Discord Webhook Error:", e));
}

function getDisplayCost(card, playerObj, isRecovery = false) {
    if (!playerObj || !playerObj.deck) return card.cost;
    let displayCost = card.cost;
    
    // 魔導杖ウィル
    const hasWill = playerObj.deck.passives.some(p => p.name === '魔導杖ウィル' && !p.isDisabled);
    if (hasWill && card.category.includes('知性') && card.category.includes('アクション')) {
        displayCost = Math.max(0, displayCost - 1);
    }
    
    if (isRecovery) {
        // 魔弾銃士
        const hasMadanjushi = playerObj.deck.passives.some(p => p.name === '魔弾銃士' && !p.isDisabled);
        if (hasMadanjushi && card.effect.includes('弾丸')) {
            displayCost = Math.max(0, displayCost - 1);
        }
        
        // 戦士
        const hasSenshi = playerObj.deck.passives.some(p => p.name === '戦士' && !p.isDisabled);
        if (hasSenshi && card.category.includes('肉体')) {
            displayCost = Math.max(0, displayCost - 1);
        }
    }
    
    return displayCost;
}

function logMsg(msg, type = '') {
    const p = document.createElement('p');
    const playerName = (typeof player !== 'undefined' && player.name) ? player.name : 'プレイヤー';
    const prefix = `[${playerName}] `;
    
    p.innerHTML = `<span style="color:#aaa; font-size:0.75rem;">${prefix}</span>` + msg;
    if (type) p.classList.add(type);
    els.log.prepend(p);
    
    sendDiscordWebhook(prefix + msg);
}

function applyUnlockStatus() {
    const isFullUnlocked = localStorage.getItem('gatebreakers_full_unlocked') === 'true';
    const isMechaUnlocked = localStorage.getItem('gatebreakers_ex_mecha') === 'true';
    
    let allowedJobs = [...DEFAULT_TRIAL_JOBS];
    
    if (isFullUnlocked) {
        const allJobs = [...new Set(rawCardData.map(c => c.job).filter(j => j))];
        allowedJobs = allJobs.filter(j => !EXPANSION_MECHA_JOBS.includes(j));
    }
    
    if (isMechaUnlocked) {
        allowedJobs.push(...EXPANSION_MECHA_JOBS);
    }
    
    cardPool = rawCardData.filter(c => allowedJobs.includes(c.job));
    
    const btnUnlock = document.getElementById('btn-unlock-code');
    if (btnUnlock) {
        if (isFullUnlocked && isMechaUnlocked) {
            btnUnlock.innerText = "全拡張解放済み";
            btnUnlock.style.background = "#4caf50";
            btnUnlock.style.borderColor = "#4caf50";
            btnUnlock.disabled = false; // keep it clickable in case there are more codes? No, let's keep it clickable to show "already unlocked" or to add future ones.
        } else if (isFullUnlocked) {
            btnUnlock.innerText = "製品版解放済（追加コード入力）";
            btnUnlock.style.background = "#2196f3";
            btnUnlock.style.borderColor = "#2196f3";
            btnUnlock.disabled = false;
        } else {
            btnUnlock.innerText = "特典コード入力";
            btnUnlock.style.background = "#663399";
            btnUnlock.style.borderColor = "#9932cc";
            btnUnlock.disabled = false;
        }
    }
}

async function loadCards() {
    try {
        const response = await fetch('cards.json?t=' + new Date().getTime());
        if (!response.ok) throw new Error('Network response was not ok');
        rawCardData = await response.json();
        
        applyUnlockStatus();
        
        const jobSelect = document.getElementById('filter-job');
        if (jobSelect) {
            // 既存のオプションを「全ジョブ・汎用」以外クリア
            jobSelect.innerHTML = '<option value="all">全ジョブ・汎用</option>';
            const uniqueJobs = [...new Set(cardPool.map(c => c.job).filter(j => j))];
            uniqueJobs.forEach(job => {
                const opt = document.createElement('option');
                opt.value = job;
                opt.innerText = job;
                jobSelect.appendChild(opt);
            });
        }
        
        const jobPackSelect = document.getElementById('job-pack-select');
        if (jobPackSelect) {
            jobPackSelect.innerHTML = '<option value="">ジョブパック選択</option>';
            const uniqueJobs = [...new Set(cardPool.map(c => c.job).filter(j => j))];
            uniqueJobs.forEach(job => {
                const opt = document.createElement('option');
                opt.value = job;
                opt.innerText = job;
                jobPackSelect.appendChild(opt);
            });
        }
    } catch (error) {
        console.error('Failed to load cards:', error);
    }
}

async function init() {
    await loadCards();
    
    player = new Character('プレイヤー');
    showCharaScreen();
    setupCharaEvents();
    setupEvents();
    
    
    // 使い方ヘルプモーダル
    const btnHelp = document.getElementById('btn-help');
    const helpModal = document.getElementById('help-modal');
    const btnCloseHelp = document.getElementById('btn-close-help');

    if (btnHelp && helpModal && btnCloseHelp) {
        btnHelp.addEventListener('click', () => {
            helpModal.classList.remove('hidden');
        });
        btnCloseHelp.addEventListener('click', () => {
            helpModal.classList.add('hidden');
        });
        helpModal.addEventListener('click', (e) => {
            if (e.target === helpModal) {
                helpModal.classList.add('hidden');
            }
        });
    }

    // ジョブパック一括追加時に2枚以上収録されているカード枚数定義
    const JOB_PACK_CARD_COUNTS = {
        '侍': { '刀（カタナ）': 2 },
        '魔術師': { 'キュアライト': 2 },
        '魔弾銃士': { 'ハンドガン': 2 },
        '重機兵': { '鈍重な鉄槌': 2, '不落の城塞': 2 },
        '機工士': { 'オートマトンタレット': 2, 'セントリードローン': 2 }
    };

    const btnAddJobPack = document.getElementById('btn-add-job-pack');
    const jobPackSelect = document.getElementById('job-pack-select');
    if (btnAddJobPack && jobPackSelect) {
        btnAddJobPack.addEventListener('click', () => {
            const job = jobPackSelect.value;
            if (!job) {
                alert('ジョブパックを選択してください。');
                return;
            }
            
            const basePackCards = cardPool.filter(c => c.job === job);
            if (basePackCards.length === 0) return;

            // パック内の重複収録枚数に応じて展開する
            const countMap = JOB_PACK_CARD_COUNTS[job] || {};
            const packCards = [];
            basePackCards.forEach(card => {
                const count = countMap[card.name] || 1;
                for (let i = 0; i < count; i++) {
                    packCards.push(card);
                }
            });
            
            let addedCount = 0;
            let skippedCount = 0;
            let overCost = false;
            
            packCards.forEach(card => {
                const currentCost = selectedCardsForDeck.reduce((sum, c) => sum + c.cost, 0);
                if (currentCost + card.cost > player.deckCapacity) {
                    overCost = true;
                    return; // Skip this card
                }
                const effect = card.effect || '';
                if (effect.includes('制限：デッキ1枚') || effect.includes('【制限：デッキ1枚') || effect.includes('デッキに1枚制限') || effect.includes('デッキに１枚制限')) {
                    if (selectedCardsForDeck.some(c => c.name === card.name)) {
                        skippedCount++;
                        return;
                    }
                }
                if (effect.includes('◆ジョブカード')) {
                    if (selectedCardsForDeck.some(c => c.name === card.name)) {
                        skippedCount++;
                        return;
                    }
                }
                // 同名カードは3枚まで
                if (selectedCardsForDeck.filter(c => c.name === card.name).length >= 3) {
                    skippedCount++;
                    return;
                }
                
                const hasBoosted = selectedCardsForDeck.some(c => c.name === '『ブーステッド』');
                const isProhibitedByBoosted = (c) => {
                    if (c.effect && c.effect.includes('【メビウス専用】')) return false;
                    const isTargetCat = c.category.includes('アクション') || c.category.includes('リアクション') || c.category.includes('召喚') || c.category.includes('弾丸');
                    if (isTargetCat && c.cost >= 4) return true;
                    return false;
                };
                
                if (card.name === '『ブーステッド』') {
                    const originalLength = selectedCardsForDeck.length;
                    selectedCardsForDeck = selectedCardsForDeck.filter(c => !isProhibitedByBoosted(c));
                    if (selectedCardsForDeck.length < originalLength) {
                        alert('【ブーステッド制限】デッキに入っていたコスト4以上の対象カードが自動除外されました。');
                    }
                } else if (hasBoosted) {
                    if (isProhibitedByBoosted(card)) {
                        skippedCount++;
                        return;
                    }
                }
                
                selectedCardsForDeck.push({ ...card });
                addedCount++;
            });
            
            renderSelectedDeck();
            
            let msg = `${job}パックから ${addedCount} 枚追加しました。`;
            if (overCost) msg += '\n※コスト上限に達したため、一部のカードは追加されませんでした。';
            else if (skippedCount > 0) msg += '\n※重複制限等により一部のカードはスキップされました。';
            alert(msg);
        });
    }

    const btnUnlockCode = document.getElementById('btn-unlock-code');
    if (btnUnlockCode) {
        btnUnlockCode.addEventListener('click', () => {
            const code = prompt("購入特典などの各種解放コードを入力してください：");
            if (!code) return;
            
            if (code === "GATE-BREAKER-FULL") {
                if (localStorage.getItem('gatebreakers_full_unlocked') === 'true') {
                    alert("製品版はすでに解放済みです！");
                } else {
                    localStorage.setItem('gatebreakers_full_unlocked', 'true');
                    alert("コードが承認されました！製品版のジョブが解放されました。");
                    location.reload();
                }
            } else if (code === "EXPANSION-MECHA") {
                if (localStorage.getItem('gatebreakers_ex_mecha') === 'true') {
                    alert("機甲拡張版はすでに解放済みです！");
                } else {
                    localStorage.setItem('gatebreakers_ex_mecha', 'true');
                    alert("コードが承認されました！「機動騎兵」「重機兵」「機工士」が解放されました。");
                    location.reload();
                }
            } else {
                alert("コードが間違っています。");
            }
        });
    }
}

// ---------------------------
// キャラクター作成画面のロジック
// ---------------------------
function showCharaScreen() {
    document.getElementById('chara-screen').classList.remove('hidden');
    els.deckBuilderScreen.classList.add('hidden');
    els.battleScreen.classList.add('hidden');
    updateCharaUI();
}

function updateCharaUI() {
    document.getElementById('chara-level').value = player.level;
    document.getElementById('chara-boss-deck-pt').value = player.extraDeckCost || 0;
    document.getElementById('chara-points').innerText = player.unspentPoints;
    
    const statMap = { body: '肉体', int: '知性', men: '精神' };
    for (const [key, name] of Object.entries(statMap)) {
        const s = player.stats[key];
        document.getElementById(`chara-${key}-max`).innerText = s.maxVal;
        document.getElementById(`chara-${key}-cur`).innerText = s.currentVal;
        document.getElementById(`chara-${key}-spent`).innerText = s.spent;
        document.getElementById(`chara-${key}-next`).innerText = s.upgradeCost;
    }
    
    document.getElementById('chara-hand').innerText = player.maxHandSize;
    document.getElementById('chara-deck-cost').innerText = player.deckCapacity;
    document.getElementById('chara-init-val').innerText = player.baseInitiative;
}

function setupCharaEvents() {
    // ＋ボタン（タップで上昇）
    document.querySelectorAll('.chara-stat-btn-plus').forEach(btn => {
        const statKey = btn.dataset.stat;
        btn.addEventListener('click', () => {
            if (player.upgradeStat(statKey)) {
                updateCharaUI();
            } else {
                alert('ポイントが足りません！');
            }
        });
    });

    // －ボタン（タップで下降）
    document.querySelectorAll('.chara-stat-btn-minus').forEach(btn => {
        const statKey = btn.dataset.stat;
        btn.addEventListener('click', () => {
            if (player.downgradeStat(statKey)) {
                updateCharaUI();
            } else {
                alert('これ以上下げられません！');
            }
        });
    });
    
    // レベル変更
    document.getElementById('chara-level').addEventListener('change', (e) => {
        const val = parseInt(e.target.value, 10);
        if (val > 0) {
            player.setLevel(val);
            updateCharaUI();
        }
    });

    // ボス用追加デッキコスト変更
    document.getElementById('chara-boss-deck-pt').addEventListener('change', (e) => {
        const val = parseInt(e.target.value, 10) || 0;
        player.extraDeckCost = Math.max(0, val);
        updateCharaUI();
    });
    
    // デッキ構築画面へ遷移
    document.getElementById('btn-to-deck').addEventListener('click', () => {
        document.getElementById('chara-screen').classList.add('hidden');
        showDeckBuilder();
    });
}

// ---------------------------
// デッキ構築画面のロジック
// ---------------------------
function showDeckBuilder() {
    // 戦闘開始時に適用した『スティグマ』の能力値＋1補正を元に戻す（重複加算防止）
    if (player && player._stigmaApplied) {
        for (const key of ['body', 'int', 'men']) {
            player.stats[key].maxVal = Math.max(1, player.stats[key].maxVal - 1);
            player.stats[key].currentVal = Math.min(player.stats[key].maxVal, Math.max(0, player.stats[key].currentVal - 1));
        }
        player._stigmaApplied = false;
    }
    els.battleScreen.classList.add('hidden');
    els.deckBuilderScreen.classList.remove('hidden');
    
    els.builderMaxCost.innerText = player.deckCapacity;
    renderCardPool();
    renderSelectedDeck();
}

// ---------------------------
// デッキ保存・読込（localStorage）
// ---------------------------
function getSavedDecks() {
    try {
        const data = localStorage.getItem(SAVE_KEY);
        return data ? JSON.parse(data) : {};
    } catch (e) {
        return {};
    }
}

function saveDeckToSlot(slotIndex, deckName) {
    const saved = getSavedDecks();
    const cardNames = selectedCardsForDeck.map(c => c.name);
    const totalCost = selectedCardsForDeck.reduce((sum, c) => sum + c.cost, 0);
    saved[slotIndex] = {
        name: deckName || `スロット${slotIndex}`,
        cards: cardNames,
        cost: totalCost,
        count: cardNames.length,
        date: new Date().toLocaleString('ja-JP'),
        chara: {
            level: player.level,
            unspentPoints: player.unspentPoints,
            stats: {
                body: { maxVal: player.stats.body.maxVal, currentVal: player.stats.body.currentVal, spent: player.stats.body.spent },
                int: { maxVal: player.stats.int.maxVal, currentVal: player.stats.int.currentVal, spent: player.stats.int.spent },
                men: { maxVal: player.stats.men.maxVal, currentVal: player.stats.men.currentVal, spent: player.stats.men.spent }
            }
        },
        profile: player.profile || {}
    };
    try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(saved));
        return true;
    } catch (e) {
        console.error('Failed to save deck:', e);
        alert('保存に失敗しました（ブラウザの保存容量上限に達した可能性があります）。\nキャラクター画像を削除するか、不要なスロットを整理してから再度お試しください。');
        return false;
    }
}

function loadDeckFromSlot(slotIndex) {
    const saved = getSavedDecks();
    const slot = saved[slotIndex];
    if (!slot || !slot.cards || slot.cards.length === 0) return false;
    
    player.name = (slot.profile && slot.profile.name) || slot.name || `スロット${slotIndex}`;
    selectedCardsForDeck = [];
    for (const name of slot.cards) {
        let cardName = name;
        if (cardName === '獣の共鳴') cardName = '獣操棍';
        
        const cardData = cardPool.find(c => c.name === cardName);
        if (cardData) selectedCardsForDeck.push({ ...cardData });
    }
    
    if (slot.chara) {
        player.level = slot.chara.level;
        player.unspentPoints = slot.chara.unspentPoints;
        for (const key of ['body', 'int', 'men']) {
            if (slot.chara.stats[key]) {
                player.stats[key].maxVal = slot.chara.stats[key].maxVal;
                player.stats[key].currentVal = slot.chara.stats[key].currentVal;
                player.stats[key].spent = slot.chara.stats[key].spent;
            }
        }
        updateCharaUI(); // 更新しておく
    }
    
    player.profile = slot.profile || {};
    
    renderSelectedDeck();
    return true;
}

function deleteDeckSlot(slotIndex) {
    const saved = getSavedDecks();
    delete saved[slotIndex];
    localStorage.setItem(SAVE_KEY, JSON.stringify(saved));
}

function openSaveModal() {
    const saved = getSavedDecks();
    els.saveSlotList.innerHTML = '';
    
    for (let i = 1; i <= MAX_SLOTS; i++) {
        const slot = saved[i];
        const item = document.createElement('div');
        item.className = 'discard-item';
        
        if (slot) {
            const dispName = slot.name || `スロット${i}`;
            item.innerHTML = `
                <div><strong>${dispName}</strong><br><small style="color:#aaa;">${slot.count}枚 / コスト${slot.cost}</small><br><small style="color:#666;">${slot.date}</small></div>
                <div style="color:#ff5252;">上書き</div>
            `;
        } else {
            item.innerHTML = `
                <div><strong>スロット${i}</strong><br><small style="color:#555;">── 空き ──</small></div>
                <div style="color:#4caf50;">保存</div>
            `;
        }
        
        item.addEventListener('click', () => {
            if (selectedCardsForDeck.length === 0) {
                alert('保存するカードがありません。');
                return;
            }
            if (slot && !confirm(`スロット${i} を上書きしますか？`)) return;
            const deckName = prompt('保存するデータに名前をつけてください:', slot ? (slot.name || `スロット${i}`) : `デッキ${i}`);
            if (deckName === null) return; // キャンセル
            if (saveDeckToSlot(i, deckName)) {
                alert(`「${deckName || `スロット${i}`}」を保存しました！`);
                els.saveModal.classList.add('hidden');
            }
        });
        els.saveSlotList.appendChild(item);
    }
    els.saveModal.classList.remove('hidden');
}

function openLoadModal() {
    const saved = getSavedDecks();
    els.loadSlotList.innerHTML = '';
    
    for (let i = 1; i <= MAX_SLOTS; i++) {
        const slot = saved[i];
        const item = document.createElement('div');
        item.className = 'discard-item';
        
        if (slot) {
            const dispName = slot.name || `スロット${i}`;
            item.innerHTML = `
                <div><strong>${dispName}</strong><br><small style="color:#aaa;">${slot.count}枚 / コスト${slot.cost}</small><br><small style="color:#666;">${slot.date}</small></div>
                <div style="color:#4caf50;">読込</div>
            `;
            item.addEventListener('click', () => {
                if (loadDeckFromSlot(i)) {
                    alert(`スロット${i} を読み込みました！`);
                } else {
                    alert('読込に失敗しました。');
                }
                els.loadModal.classList.add('hidden');
            });
        } else {
            item.innerHTML = `
                <div><strong>スロット${i}</strong><br><small style="color:#555;">── 空き ──</small></div>
                <div style="color:#555;">──</div>
            `;
        }
        els.loadSlotList.appendChild(item);
    }
    els.loadModal.classList.remove('hidden');
}


let activeTooltipTarget = null;
document.addEventListener('touchstart', (e) => {
    const tooltipEl = document.getElementById('hover-tooltip');
    if (tooltipEl && !tooltipEl.classList.contains('hidden')) {
        if (!activeTooltipTarget || !activeTooltipTarget.contains(e.target)) {
            tooltipEl.classList.add('hidden');
            activeTooltipTarget = null;
        }
    }
}, {passive: true});

let tooltipTimeout;
function addTooltip(element, card) {
    const tooltipEl = document.getElementById('hover-tooltip');
    if (!tooltipEl) return;
    
    const showTooltip = (e) => {
        let x, y;
        if (e.touches && e.touches.length > 0) {
            x = e.touches[0].clientX;
            y = e.touches[0].clientY;
        } else {
            x = e.clientX;
            y = e.clientY;
        }
        
        let effectText = card.effect || '効果なし';
        effectText = effectText.replace(/\n/g, '<br>');
        
        tooltipEl.innerHTML = `<strong style="color:#ffcc00">${card.name}</strong><br><span style="color:#ccc; font-size:0.75rem">${card.category} / コスト:${card.cost} / 強度:+${card.strength}</span><div style="margin-top:6px; padding-top:6px; border-top:1px solid #555;">${effectText}</div>`;
        tooltipEl.classList.remove('hidden');
        
        let top = y - 10 - tooltipEl.offsetHeight;
        let left = x + 10;
        
        if (top < 10) top = y + 20; 
        if (left + tooltipEl.offsetWidth > window.innerWidth) left = window.innerWidth - tooltipEl.offsetWidth - 10;
        
        tooltipEl.style.top = top + 'px';
        tooltipEl.style.left = left + 'px';
        activeTooltipTarget = element;
    };

    const hideTooltip = () => {
        tooltipEl.classList.add('hidden');
        clearTimeout(tooltipTimeout);
    };

    element.addEventListener('mouseenter', (e) => {
        tooltipTimeout = setTimeout(() => showTooltip(e), 400);
    });
    element.addEventListener('mouseleave', hideTooltip);
    element.addEventListener('click', hideTooltip);
    
    let isLongPressFired = false;
    element.addEventListener('touchstart', (e) => {
        isLongPressFired = false;
        tooltipTimeout = setTimeout(() => {
            isLongPressFired = true;
            showTooltip(e);
        }, 500);
    }, {passive: true});
    
    // 長押し後、指を離しても消えないようにする
    // element.addEventListener('touchend', hideTooltip); を削除
    element.addEventListener('touchmove', () => {
        if (!isLongPressFired) hideTooltip();
    }, {passive: true});
    
    element.addEventListener('contextmenu', (e) => {
        if (isLongPressFired || !tooltipEl.classList.contains('hidden')) {
            e.preventDefault();
        }
    });
    
    element.addEventListener('click', (e) => {
        if (isLongPressFired) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            isLongPressFired = false;
            activeTooltipTarget = element; // keep track so global tap outside can close it
        } else {
            hideTooltip();
        }
    }, true);
}

function renderCardPool() {
    els.cardPoolList.innerHTML = '';
    
    const filterJob = document.getElementById('filter-job') ? document.getElementById('filter-job').value : 'all';
    const filterAttr = document.getElementById('filter-attr') ? document.getElementById('filter-attr').value : 'all';
    const filterType = document.getElementById('filter-type') ? document.getElementById('filter-type').value : 'all';
    const sortCost = document.getElementById('sort-cost') ? document.getElementById('sort-cost').value : 'default';

    let displayPool = [...cardPool];

    if (filterJob !== 'all') {
        displayPool = displayPool.filter(c => c.job === filterJob);
    }

    if (filterAttr !== 'all') {
        displayPool = displayPool.filter(c => c.category.includes(filterAttr));
    }
    
    if (filterType !== 'all') {
        if (filterType === 'アクション') {
            // 「リアクション」にも「アクション」が含まれるため除外する
            displayPool = displayPool.filter(c => c.category.includes('アクション') && !c.category.includes('リアクション'));
        } else {
            displayPool = displayPool.filter(c => c.category.includes(filterType));
        }
    }

    if (sortCost === 'asc') {
        displayPool.sort((a, b) => a.cost - b.cost);
    } else if (sortCost === 'desc') {
        displayPool.sort((a, b) => b.cost - a.cost);
    }
    
    displayPool.forEach(card => {
        const div = document.createElement('div');
        div.className = 'pool-item';
        div.innerHTML = `
            <div class="pool-item-info">
                <strong>${card.name}</strong>
                <small style="color:#aaa;">${card.category}</small>
            </div>
            <div class="pool-item-stats">
                コスト:${card.cost} / 強度:+${card.strength}
            </div>
        `;
        addTooltip(div, card);
        div.addEventListener('click', () => {
            const currentCost = selectedCardsForDeck.reduce((sum, c) => sum + c.cost, 0);
            if (currentCost + card.cost > player.deckCapacity) {
                alert(`コストオーバーです！（上限: ${player.deckCapacity}）`);
                return;
            }
            if (card.effect.includes('制限：デッキ1枚') || card.effect.includes('【制限：デッキ1枚') || card.effect.includes('デッキに1枚制限') || card.effect.includes('デッキに１枚制限')) {
                if (selectedCardsForDeck.some(c => c.name === card.name)) {
                    alert(`「${card.name}」はデッキに1枚しか入れられません。`);
                    return;
                }
            }
            
            if (card.effect.includes('◆ジョブカード')) {
                if (selectedCardsForDeck.some(c => c.name === card.name)) {
                    alert(`「${card.name}」はジョブカードのため、同じカードを2枚以上入れることはできません。`);
                    return;
                }
            }

            // 同名カードは3枚まで
            if (selectedCardsForDeck.filter(c => c.name === card.name).length >= 3) {
                alert(`「${card.name}」はデッキに3枚までしか入れられません。`);
                return;
            }
            
            // 「ブーステッド」選択時の特別ルール
            const hasBoosted = selectedCardsForDeck.some(c => c.name === '『ブーステッド』');
            
            const isProhibitedByBoosted = (c) => {
                if (c.effect && c.effect.includes('【メビウス専用】')) return false; // 専用カードは許可
                
                // コスト4以上の アクション・リアクション・召喚・弾丸 を禁止
                const isTargetCat = c.category.includes('アクション') || c.category.includes('リアクション') || c.category.includes('召喚') || c.category.includes('弾丸');
                if (isTargetCat && c.cost >= 4) {
                    return true;
                }
                return false;
            };
            
            if (card.name === '『ブーステッド』') {
                const originalLength = selectedCardsForDeck.length;
                selectedCardsForDeck = selectedCardsForDeck.filter(c => !isProhibitedByBoosted(c));
                if (selectedCardsForDeck.length < originalLength) {
                    alert('【ブーステッド制限】デッキに入っていたコスト4以上の対象カード（アクション/リアクション/召喚/弾丸）を自動除外しました。');
                }
            } else if (hasBoosted) {
                if (isProhibitedByBoosted(card)) {
                    alert('【ブーステッド制限】コスト4以上の対象カード（アクション/リアクション/召喚/弾丸）はデッキに追加できません。');
                    return;
                }
            }
            
            selectedCardsForDeck.push(card);
            renderSelectedDeck();
        });
        els.cardPoolList.appendChild(div);
    });
}

// フィルター・ソート用のイベントリスナーを登録
setTimeout(() => {
    const jobSel = document.getElementById('filter-job');
    const attrSel = document.getElementById('filter-attr');
    const typeSel = document.getElementById('filter-type');
    const costSel = document.getElementById('sort-cost');
    if (jobSel) jobSel.addEventListener('change', renderCardPool);
    if (attrSel) attrSel.addEventListener('change', renderCardPool);
    if (typeSel) typeSel.addEventListener('change', renderCardPool);
    if (costSel) costSel.addEventListener('change', renderCardPool);
}, 100);

function renderSelectedDeck() {
    const currentCost = selectedCardsForDeck.reduce((sum, c) => sum + c.cost, 0);
    els.builderCost.innerText = currentCost;
    els.selectedCount.innerText = selectedCardsForDeck.length;
    
    if (currentCost > player.deckCapacity) els.builderCost.classList.add('over-cost');
    else els.builderCost.classList.remove('over-cost');
    
    els.selectedDeckList.innerHTML = '';
    selectedCardsForDeck.forEach((card, idx) => {
        const cardDiv = document.createElement('div');
        cardDiv.className = 'card';
        cardDiv.innerHTML = `
            <div class="card-name" style="font-size:0.8rem">${card.name}</div>
            <div class="card-stats" style="margin-top:auto;"><span>C:${card.cost}</span></div>
        `;
        // datasetにindexを持たせてSortableでの並び替え時に参照可能にする（あるいはDOMの順序から取得）
        cardDiv.dataset.id = card.name + "_" + idx; // unique enough for key if needed
        cardDiv.dataset.idx = idx;
        
        addTooltip(cardDiv, card);
        cardDiv.addEventListener('click', () => {
            // SortableJSのドラッグ終了時のクリック誤爆を防ぐ
            if (cardDiv.classList.contains('sortable-drag')) return;
            const currentIdx = parseInt(cardDiv.dataset.idx, 10);
            selectedCardsForDeck.splice(currentIdx, 1);
            renderSelectedDeck();
        });
        els.selectedDeckList.appendChild(cardDiv);
    });
}

// ---------------------------
// バトル画面のロジック
// ---------------------------
function setupEvents() {
    // SortableJS initialization for selected deck list
    if (typeof Sortable !== 'undefined' && els.selectedDeckList) {
        new Sortable(els.selectedDeckList, {
            animation: 150,
            delay: 200,
            delayOnTouchOnly: true,
            touchStartThreshold: 5,
            ghostClass: 'sortable-ghost',
            onEnd: function (evt) {
                // Update the array based on the new DOM order
                const oldIndex = evt.oldIndex;
                const newIndex = evt.newIndex;
                if (oldIndex !== newIndex) {
                    const movedItem = selectedCardsForDeck.splice(oldIndex, 1)[0];
                    selectedCardsForDeck.splice(newIndex, 0, movedItem);
                    // Re-render to update index data attributes
                    renderSelectedDeck();
                }
            }
        });
    }

    // デッキ保存ボタン
    els.btnSaveDeck.addEventListener('click', () => openSaveModal());
    els.btnCloseSave.addEventListener('click', () => els.saveModal.classList.add('hidden'));

    // キャラ設定モーダル
    const btnCharaProfile = document.getElementById('btn-chara-profile');
    const profileModal = document.getElementById('profile-modal');
    if (btnCharaProfile && profileModal) {
        let pendingProfileIconDataUrl = '';
        const iconInput = document.getElementById('prof-icon-input');
        const iconPreview = document.getElementById('prof-icon-preview');
        const iconPlaceholder = document.getElementById('prof-icon-placeholder');
        const btnClearIcon = document.getElementById('btn-clear-prof-icon');

        const updateProfileIconPreview = (dataUrl) => {
            if (!iconPreview || !iconPlaceholder) return;
            if (dataUrl) {
                iconPreview.src = dataUrl;
                iconPreview.style.display = 'block';
                iconPlaceholder.style.display = 'none';
            } else {
                iconPreview.removeAttribute('src');
                iconPreview.style.display = 'none';
                iconPlaceholder.style.display = 'inline';
            }
        };

        // アップロード画像を長辺最大512pxへリサイズして保存用DataURLを生成（透過PNG維持、大容量時はJPEGフォールバック）
        const resizeIconFileToDataUrl = (file) => new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
                const img = new Image();
                img.onload = () => {
                    const maxSide = 512;
                    let targetW = img.width;
                    let targetH = img.height;
                    if (targetW > maxSide || targetH > maxSide) {
                        const scale = maxSide / Math.max(targetW, targetH);
                        targetW = Math.max(1, Math.round(targetW * scale));
                        targetH = Math.max(1, Math.round(targetH * scale));
                    }
                    const canvas = document.createElement('canvas');
                    canvas.width = targetW;
                    canvas.height = targetH;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, targetW, targetH);

                    let dataUrl = canvas.toDataURL('image/png');
                    // PNGが約400KBを超える場合（写真系等）はJPEGへ軽量化
                    if (dataUrl.length > 550000) {
                        dataUrl = canvas.toDataURL('image/jpeg', 0.85);
                    }
                    canvas.width = 0;
                    canvas.height = 0;
                    resolve(dataUrl);
                };
                img.onerror = () => reject(new Error('画像の読み込みに失敗しました。'));
                img.src = reader.result;
            };
            reader.onerror = () => reject(new Error('ファイルの読み込みに失敗しました。'));
            reader.readAsDataURL(file);
        });

        if (iconInput) {
            iconInput.addEventListener('change', async (e) => {
                const file = e.target.files && e.target.files[0];
                if (!file) return;
                try {
                    pendingProfileIconDataUrl = await resizeIconFileToDataUrl(file);
                    updateProfileIconPreview(pendingProfileIconDataUrl);
                } catch (err) {
                    console.error('Icon load error:', err);
                    alert('画像の読み込みに失敗しました。別の画像ファイルをお試しください。');
                }
            });
        }

        if (btnClearIcon) {
            btnClearIcon.addEventListener('click', () => {
                pendingProfileIconDataUrl = '';
                if (iconInput) iconInput.value = '';
                updateProfileIconPreview('');
            });
        }

        btnCharaProfile.addEventListener('click', () => {
            if (!player.profile) player.profile = {};
            
            // Load current profile into inputs
            pendingProfileIconDataUrl = player.profile.iconDataUrl || '';
            if (iconInput) iconInput.value = '';
            updateProfileIconPreview(pendingProfileIconDataUrl);

            document.getElementById('prof-name').value = player.profile.name || player.name || '';
            document.getElementById('prof-gender').value = player.profile.gender || '';
            document.getElementById('prof-age').value = player.profile.age || '';
            document.getElementById('prof-important').value = player.profile.important || '';
            document.getElementById('prof-dislike').value = player.profile.dislike || '';
            document.getElementById('prof-appearance').value = player.profile.appearance || '';
            document.getElementById('prof-memo').value = player.profile.memo || '';
            for (let i = 1; i <= 10; i++) {
                document.getElementById('prof-q' + i).value = player.profile['q' + i] || '';
            }
            
            profileModal.classList.remove('hidden');
        });
        
        document.getElementById('btn-close-profile').addEventListener('click', () => {
            profileModal.classList.add('hidden');
        });
        
        document.getElementById('btn-save-profile').addEventListener('click', () => {
            if (!player.profile) player.profile = {};
            
            player.profile.iconDataUrl = pendingProfileIconDataUrl;
            player.profile.name = document.getElementById('prof-name').value;
            player.name = player.profile.name; // player.nameにも反映
            player.profile.gender = document.getElementById('prof-gender').value;
            player.profile.age = document.getElementById('prof-age').value;
            player.profile.important = document.getElementById('prof-important').value;
            player.profile.dislike = document.getElementById('prof-dislike').value;
            player.profile.appearance = document.getElementById('prof-appearance').value;
            player.profile.memo = document.getElementById('prof-memo').value;
            for (let i = 1; i <= 10; i++) {
                player.profile['q' + i] = document.getElementById('prof-q' + i).value;
            }
            
            alert('キャラクター設定を保存しました。\n※デッキを保存（またはバトル開始）するまで永続化されません。');
            profileModal.classList.add('hidden');
        });
    }

    
    // デッキ読込ボタン
    els.btnLoadDeck.addEventListener('click', () => openLoadModal());

    // デッキ出力ボタン
    if (els.btnExportDeck) {
        els.btnExportDeck.addEventListener('click', () => {
            // カスタム選択UIを表示
            const overlay = document.createElement('div');
            overlay.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.7); display:flex; justify-content:center; align-items:center; z-index:9999;';
            const box = document.createElement('div');
            box.style.cssText = 'background:#222; border-radius:10px; padding:20px; text-align:center; min-width:280px;';
            box.innerHTML = '<div style="color:#fff; font-size:1rem; margin-bottom:15px; font-weight:bold;">デッキの並び順を選択</div>'
                + '<button class="exp-btn-cost" style="display:block; width:100%; padding:12px; margin-bottom:8px; font-size:0.9rem; background:#4a90d9; color:#fff; border:none; border-radius:6px; cursor:pointer;">コスト順</button>'
                + '<button class="exp-btn-sel" style="display:block; width:100%; padding:12px; margin-bottom:8px; font-size:0.9rem; background:#d9a04a; color:#fff; border:none; border-radius:6px; cursor:pointer;">カード選択順</button>'
                + '<button class="exp-btn-cancel" style="display:block; width:100%; padding:10px; font-size:0.8rem; background:#555; color:#ccc; border:none; border-radius:6px; cursor:pointer;">キャンセル</button>';
            overlay.appendChild(box);
            document.body.appendChild(overlay);
            
            const doExport = (isCostOrder) => {
                document.body.removeChild(overlay);
                let exportText = '【キャラクター情報】\n';
                exportText += '肉体: ' + player.stats.body.maxVal + ' / 知性: ' + player.stats.int.maxVal + ' / 精神: ' + player.stats.men.maxVal + '\n';
                exportText += 'レベル: ' + player.level + '\n';
                exportText += 'イニシアチブ基礎値: ' + player.baseInitiative + '\n';
                exportText += '手札上限: ' + player.maxHandSize + '枚\n';
                const curCost = selectedCardsForDeck.reduce((sum, c) => sum + c.cost, 0);
                exportText += 'デッキポイント(コスト): ' + curCost + ' / ' + player.deckCapacity + '\n\n';
                if (isCostOrder) {
                    exportText += '【デッキ内容 (' + selectedCardsForDeck.length + '枚) ― コスト順】\n';
                    const sorted = [...selectedCardsForDeck].sort((a, b) => a.cost - b.cost);
                    sorted.forEach(c => { exportText += '- ' + c.name + ' (コスト:' + c.cost + ')\n'; });
                } else {
                    exportText += '【デッキ内容 (' + selectedCardsForDeck.length + '枚) ― 選択順】\n';
                    selectedCardsForDeck.forEach((c, i) => { exportText += (i + 1) + '. ' + c.name + ' (コスト:' + c.cost + ')\n'; });
                }
                
                if (player.profile) {
                    exportText += '\n【キャラクター設定】\n';
                    if (player.profile.name) exportText += '名前: ' + player.profile.name + '\n';
                    if (player.profile.gender) exportText += '性別: ' + player.profile.gender + '\n';
                    if (player.profile.age) exportText += '年齢: ' + player.profile.age + '\n';
                    if (player.profile.important) exportText += '大事なもの: ' + player.profile.important + '\n';
                    if (player.profile.dislike) exportText += '嫌いなもの: ' + player.profile.dislike + '\n';
                    if (player.profile.appearance) exportText += '身長・体重・外見: ' + player.profile.appearance + '\n';
                    if (player.profile.memo) exportText += 'メモ: ' + player.profile.memo + '\n';
                    
                    for (let i = 1; i <= 10; i++) {
                        if (player.profile['q' + i]) {
                            exportText += 'Q' + i + ': ' + player.profile['q' + i] + '\n';
                        }
                    }
                }
                // クリップボードコピー（フォールバック付き）
                let copied = false;
                try {
                    const ta = document.createElement('textarea');
                    ta.value = exportText;
                    ta.style.cssText = 'position:fixed; left:-9999px; top:-9999px;';
                    document.body.appendChild(ta);
                    ta.select();
                    ta.setSelectionRange(0, ta.value.length);
                    copied = document.execCommand('copy');
                    document.body.removeChild(ta);
                } catch (e) { copied = false; }
                if (copied) {
                    alert('デッキデータをクリップボードにコピーしました！\n\n' + exportText);
                } else {
                    alert('デッキデータ:\n\n' + exportText);
                }
            };
            box.querySelector('.exp-btn-cost').addEventListener('click', () => doExport(true));
            box.querySelector('.exp-btn-sel').addEventListener('click', () => doExport(false));
            box.querySelector('.exp-btn-cancel').addEventListener('click', () => document.body.removeChild(overlay));
        });
    }

    // ココフォリア用ルームZIP出力ボタン
    if (els.btnExportCcfoliaZip) {
        els.btnExportCcfoliaZip.addEventListener('click', async () => {
            if (selectedCardsForDeck.length === 0) {
                alert('出力するカードがありません。先にデッキへカードを追加してください。');
                return;
            }
            const originalText = els.btnExportCcfoliaZip.innerText;
            els.btnExportCcfoliaZip.disabled = true;
            els.btnExportCcfoliaZip.innerText = '生成中...';
            try {
                const result = await exportDeckToCcfoliaZip(selectedCardsForDeck, player);
                const charInfo = result.hasCharacter
                    ? `・キャラクターコマ：1体（画像${result.hasIcon ? 'あり' : 'なし'}）\n`
                    : '';
                alert(
                    `ココフォリア用ZIPを生成・ダウンロードしました！\n\n` +
                    charInfo +
                    `・山札デッキ：${result.mountainCount}枚\n` +
                    `・パッシブデッキ：${result.passiveCount}枚\n\n` +
                    `【使い方】\n` +
                    `ダウンロードした .zip ファイルを、ココフォリアのルーム画面へそのままドラッグ＆ドロップすると、キャラクターコマ・山札・パッシブがまとめて追加されます。\n` +
                    `公開したカードにマウスカーソルを合わせると、効果全文がポップアップ表示されます。`
                );
            } catch (err) {
                console.error('CCFOLIA ZIP export error:', err);
                alert('ココフォリア用ZIPの生成に失敗しました。\n' + (err && err.message ? err.message : String(err)));
            } finally {
                els.btnExportCcfoliaZip.disabled = false;
                els.btnExportCcfoliaZip.innerText = originalText;
            }
        });
    }
    els.btnCloseLoad.addEventListener('click', () => els.loadModal.classList.add('hidden'));

    // テキストからデッキ読込
    const btnImportText = document.getElementById('btn-import-text');
    if (btnImportText) {
        btnImportText.addEventListener('click', () => {
            try {
                const textArea = document.getElementById('import-text-area');
                const text = textArea.value;
                if (!text.trim()) {
                    alert("テキストを入力してください。");
                    return;
                }

                // 全角記号を半角に正規化
                const normalizedText = text.replace(/\uff1a/g, ':').replace(/\uff08/g, '(').replace(/\uff09/g, ')');

                // 能力値のパース
                const statsMatch = normalizedText.match(/肉体:\s*(\d+)\s*\/\s*知性:\s*(\d+)\s*\/\s*精神:\s*(\d+)/);
                if (statsMatch) {
                    player.stats.body.maxVal = parseInt(statsMatch[1]);
                    player.stats.body.currentVal = player.stats.body.maxVal;
                    player.stats.int.maxVal = parseInt(statsMatch[2]);
                    player.stats.int.currentVal = player.stats.int.maxVal;
                    player.stats.men.maxVal = parseInt(statsMatch[3]);
                    player.stats.men.currentVal = player.stats.men.maxVal;
                }

                // レベルのパース
                const levelMatch = normalizedText.match(/レベル:\s*(\d+)/);
                if (levelMatch) player.level = parseInt(levelMatch[1]);


                // デッキのパース
                const newDeck = [];
                const notFound = [];
                const overLimitSkipped = [];
                const dLines = normalizedText.split(/\r\n|\r|\n/);
                let inDeckSection = false;
                
                for (let line of dLines) {
                    line = line.trim();
                    if (line.startsWith('【デッキ内容')) {
                        inDeckSection = true;
                        continue;
                    }
                    if (inDeckSection && line.startsWith('【')) {
                        inDeckSection = false;
                        continue;
                    }
                    if (inDeckSection) {
                        const cardMatch = line.match(/^(?:-|\d+[.\uFF0E])\s*(.+?)\s*\(コスト:/);
                        if (cardMatch) {
                            const cardName = cardMatch[1].trim();
                            const cardData = cardPool.find(c => c.name === cardName);
                            if (cardData) {
                                const isOnePerDeck = (cardData.effect && (cardData.effect.includes('制限：デッキ1枚') || cardData.effect.includes('【制限：デッキ1枚') || cardData.effect.includes('デッキに1枚制限') || cardData.effect.includes('デッキに１枚制限') || cardData.effect.includes('◆ジョブカード')));
                                const maxAllowed = isOnePerDeck ? 1 : 3;
                                if (newDeck.filter(c => c.name === cardData.name).length >= maxAllowed) {
                                    overLimitSkipped.push(cardName);
                                } else {
                                    newDeck.push({ ...cardData });
                                }
                            } else {
                                notFound.push(cardName);
                            }
                        }
                    }
                }

                // キャラクター設定のパース
                const profileSection = normalizedText.match(/【キャラクター設定】([\s\S]*)/);
                if (profileSection) {
                    const profileText = profileSection[1];
                    if (!player.profile) player.profile = {};
                    
                    const pMatch = (key, regex) => {
                        const m = profileText.match(regex);
                        if (m) player.profile[key] = m[1].trim();
                    };
                    pMatch('name', /名前:\s*(.+)/);
                    if (player.profile.name) player.name = player.profile.name;
                    pMatch('gender', /性別:\s*(.+)/);
                    pMatch('age', /年齢:\s*(.+)/);
                    pMatch('important', /大事なもの:\s*(.+)/);
                    pMatch('dislike', /嫌いなもの:\s*(.+)/);
                    pMatch('appearance', /身長・体重・外見:\s*(.+)/);
                    pMatch('memo', /メモ:\s*(.+)/);
                    
                    for (let i = 1; i <= 10; i++) {
                        pMatch('q' + i, new RegExp('Q' + i + ':\\s*(.+)'));
                    }
                }

                if (newDeck.length > 0) {
                    selectedCardsForDeck = newDeck;
                    
                    try { updateCharaUI(); } catch(e) { console.warn('updateCharaUI skipped:', e); }
                    renderSelectedDeck();
                    els.loadModal.classList.add('hidden');
                    textArea.value = '';
                    
                    let msg = 'デッキの構築に成功しました！（' + newDeck.length + '枚のカードを読み込みました）';
                    if (overLimitSkipped.length > 0) {
                        msg += '\n\n⚠ デッキ枚数制限（1枚制限または同名3枚上限）のため、以下は除外されました:\n' + [...new Set(overLimitSkipped)].join('\n');
                    }
                    if (notFound.length > 0) {
                        msg += '\n\n⚠ 以下のカードは見つかりませんでした:\n' + notFound.join('\n');
                    }
                    alert(msg);
                } else {
                    alert("【エラー】カードが読み取れませんでした。\n※「【デッキ内容」の行が含まれているか確認してください。");
                }
            } catch (err) {
                alert("予期せぬエラー: " + err.message);
                console.error(err);
            }
        });
    }
    // イニシアチブ手動調整ボタン（影縫い等の効果用）
    document.getElementById('btn-init-up').addEventListener('click', () => {
        player.initiativeModifier = (player.initiativeModifier || 0) + 1;
        logMsg(`イニシアチブを手動で＋1しました（調整値: ${player.initiativeModifier >= 0 ? '+' : ''}${player.initiativeModifier}）`);
        updateUI();
    });
    document.getElementById('btn-init-down').addEventListener('click', () => {
        player.initiativeModifier = (player.initiativeModifier || 0) - 1;
        player._alchemistUsed = false; // 1ラウンド1回の制限をリセット
        logMsg(`イニシアチブを手動で−1しました（調整値: ${player.initiativeModifier >= 0 ? '+' : ''}${player.initiativeModifier}）`);
        updateUI();
    });

    document.getElementById('btn-manual-heal').addEventListener('click', () => {
        window.dispatchEvent(new CustomEvent('requestStatHeal', {
            detail: {
                amount: 1,
                playerObj: player,
                desc: "【味方からの回復・手動回復】回復する能力値を1つ選んでください。（各1点回復）"
            }
        }));
    });

    // バトル開始ボタン
    els.btnStartBattle.addEventListener('click', () => {
        const currentCost = selectedCardsForDeck.reduce((sum, c) => sum + c.cost, 0);
        if (selectedCardsForDeck.length === 0) {
            alert('カードを選択してください！');
            return;
        }
        
        // 同名カード枚数制限（1枚制限・3枚制限）のバリデーション
        const cardCounts = {};
        const onePerDeckNames = new Set();
        for (const c of selectedCardsForDeck) {
            cardCounts[c.name] = (cardCounts[c.name] || 0) + 1;
            if (c.effect && (c.effect.includes('制限：デッキ1枚') || c.effect.includes('【制限：デッキ1枚') || c.effect.includes('デッキに1枚制限') || c.effect.includes('デッキに１枚制限') || c.effect.includes('◆ジョブカード'))) {
                onePerDeckNames.add(c.name);
            }
        }
        const overOneLimitNames = Object.entries(cardCounts)
            .filter(([name, count]) => onePerDeckNames.has(name) && count > 1)
            .map(([name, count]) => `${name} (${count}枚)`);
        if (overOneLimitNames.length > 0) {
            alert(`【制限】以下のカードはデッキに1枚までしか入れられません。\n減らしてください：\n${overOneLimitNames.join('\n')}`);
            return;
        }
        const overLimitNames = Object.entries(cardCounts)
            .filter(([, count]) => count > 3)
            .map(([name, count]) => `${name} (${count}枚)`);
        if (overLimitNames.length > 0) {
            alert(`【制限】同名のカードはデッキに3枚までしか入れられません。\n以下のカードを減らしてください：\n${overLimitNames.join('\n')}`);
            return;
        }
        
        // ウィスプ（他召喚カードを所有）のバリデーション
        const wispCards = selectedCardsForDeck.filter(c => c.name === 'ウィスプ');
        if (wispCards.length > 0) {
            const hasOtherSummon = selectedCardsForDeck.some(c => c.name !== 'ウィスプ' && (c.category.includes('召喚') || c.effect.includes('召喚・攻') || c.effect.includes('召喚　攻') || c.effect.includes('召喚 攻')));
            if (!hasOtherSummon) {
                alert('【制限】「ウィスプ」をデッキに入れるには、他に「召喚」カードを入れる必要があります。');
                return;
            }
        }
        
        if (currentCost !== player.deckCapacity) {
            if(!confirm(`現在のコスト合計(${currentCost})がデッキ上限(${player.deckCapacity})と等しくありません。このまま開始しますか？\n※仕様:コストが等しくなるように組むのが推奨されます。`)){
                return;
            }
        }
        
        els.deckBuilderScreen.classList.add('hidden');
        els.battleScreen.classList.remove('hidden');
        
        // デッキのセットアップ
        const cardNames = selectedCardsForDeck.map(c => c.name);
        player.deck.start(cardPool, cardNames);
        currentCombo = [];
        undoHistory = [];
        player._boostedUsed = false;
        player._hasAttackedThisBattle = false;
        player._scrapRecycleCount = 0;
        player._ninjaInitialDrawDone = false;
        player._stigmaApplied = false;

        // 『スティグマ』効果：戦闘開始時に全能力値＋1（手札上限＋1は maxHandSize で自動適用）
        if (player.deck.passives.some(p => p.name === '『スティグマ』' && !p.isDisabled)) {
            for (const key of ['body', 'int', 'men']) {
                player.stats[key].maxVal += 1;
                player.stats[key].currentVal += 1;
            }
            player._stigmaApplied = true;
            logMsg('【『スティグマ』】全ての能力値が＋1、手札上限が＋1されました！', 'important');
        }
        
        logMsg('戦闘開始！パッシブカードは自動的に装備されました。', 'important');
        
        updateUI();
    });

    // 任意のタイミングで1枚手動ドローする機能（味方からの効果など）
    const btnManualDraw = document.getElementById('btn-manual-draw');
    if (btnManualDraw) {
        btnManualDraw.addEventListener('click', () => {
            if (player.deck.mountain.length > 0) {
                if (confirm('山札から1枚ドローしますか？（※味方からの効果用などの手動ドロー）')) {
                    player.deck.draw(1);
                    logMsg('手動で山札から1枚ドローしました！', 'important');
                    updateUI();
                }
            } else {
                alert('山札がありません。');
            }
        });
    }

    // 手札補充（山札から手札上限まで引く）の共通処理
    let pendingDrawAfterRecover = false;
    const executeDrawToMax = (isAfterRecover = false) => {
        const drawAmount = Math.max(0, player.maxHandSize - player.deck.hand.length);
        if (drawAmount === 0) {
            if (!isAfterRecover) {
                logMsg('手札はすでに上限まであります。');
                return;
            }
            logMsg('捨札回収により手札が上限に達したため、山札からの補充は完了しました。');
        } else {
            const drawn = player.deck.draw(drawAmount);
            if (drawn > 0) {
                logMsg(isAfterRecover ? `続けて山札から ${drawn} 枚ドローしました。` : `${drawn}枚ドローしました。`);
            } else {
                logMsg('山札がありません！リフレッシュを使用してください。', 'damage');
            }
        }
        
        // 忍者パッシブの戦闘開始時効果：初回手札補充後に追加で山札から1枚引く（重複しない）
        if (!player._ninjaInitialDrawDone) {
            player._ninjaInitialDrawDone = true;
            const hasNinja = player.deck.passives.some(p => p.name === '忍者' && !p.isDisabled);
            if (hasNinja) {
                const extraDrawn = player.deck.draw(1);
                if (extraDrawn > 0) {
                    logMsg(`【忍者】の効果発動！戦闘開始時の追加効果で、山札からさらに1枚引いた！`, 'important');
                }
            }
        }

        // 新ラウンド開始時に各ターン1回フラグをリセット
        player.deck.hasUsedCyomancer = false;
        player.deck.hasUsedKyoudousensen = false;
        player._undeadUsed = false;
        
        updateUI();
    };

    // ドロー（手札上限まで引く：捨札がある場合は回収するか選択できる）
    els.btnDraw.addEventListener('click', () => {
        const drawAmount = Math.max(0, player.maxHandSize - player.deck.hand.length);
        if (drawAmount === 0) {
            logMsg('手札はすでに上限まであります。');
            return;
        }

        const hasRideOnRecoverable = player.deck.passives.some(p => p.name === 'ライドオン' && !p.isDisabled)
            && player.deck.summons.length > 0
            && player.deck.void.some(c => c.cost <= 3);

        // 捨札がない（回収対象がない）場合はそのまま山札から補充
        if (player.deck.discard.length === 0 && !hasRideOnRecoverable) {
            executeDrawToMax(false);
            return;
        }

        // 捨札から回収するかしないかを選択するモーダルを表示
        const overlay = document.createElement('div');
        overlay.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.75); display:flex; justify-content:center; align-items:center; z-index:9999; padding:16px; box-sizing:border-box;';
        const box = document.createElement('div');
        box.style.cssText = 'background:#222; border:1px solid #555; border-radius:10px; padding:20px; text-align:center; width:100%; max-width:320px; box-shadow:0 4px 20px rgba(0,0,0,0.7);';
        box.innerHTML = `
            <div style="color:#ffff99; font-size:1.1rem; margin-bottom:10px; font-weight:bold;">手札補充</div>
            <div style="color:#ddd; font-size:0.85rem; margin-bottom:16px; line-height:1.5;">
                捨札からカードを回収しますか？<br>
                <span style="color:#aaa; font-size:0.75rem;">（現在の手札: ${player.deck.hand.length} / ${player.maxHandSize}枚、捨札: ${player.deck.discard.length}枚）</span>
            </div>
            <button class="draw-opt-recover" style="display:block; width:100%; padding:12px; margin-bottom:10px; font-size:0.95rem; font-weight:bold; background:#1976d2; color:#fff; border:none; border-radius:6px; cursor:pointer;">捨札から回収する<br><span style="font-size:0.75rem; font-weight:normal; color:#e3f2fd;">（回収後に残りを山札から補充）</span></button>
            <button class="draw-opt-deck" style="display:block; width:100%; padding:12px; margin-bottom:10px; font-size:0.95rem; font-weight:bold; background:#4caf50; color:#fff; border:none; border-radius:6px; cursor:pointer;">回収せず山札から補充する</button>
            <button class="draw-opt-cancel" style="display:block; width:100%; padding:10px; font-size:0.85rem; background:#555; color:#ddd; border:none; border-radius:6px; cursor:pointer;">キャンセル</button>
        `;
        overlay.appendChild(box);
        document.body.appendChild(overlay);

        const closeOverlay = () => {
            if (overlay.parentNode) document.body.removeChild(overlay);
        };

        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) closeOverlay();
        });
        box.querySelector('.draw-opt-recover').addEventListener('click', () => {
            closeOverlay();
            pendingDrawAfterRecover = true;
            openDiscardRecoveryModal();
        });
        box.querySelector('.draw-opt-deck').addEventListener('click', () => {
            closeOverlay();
            pendingDrawAfterRecover = false;
            executeDrawToMax(false);
        });
        box.querySelector('.draw-opt-cancel').addEventListener('click', () => {
            closeOverlay();
        });
    });
    
    // 手動ダメージ補正UIの制御
    let manualDmgBonus = 0;
    const btnManualMinus = document.getElementById('btn-manual-dmg-minus');
    const btnManualPlus = document.getElementById('btn-manual-dmg-plus');
    const manualDmgVal = document.getElementById('manual-dmg-val');
    
    if (btnManualMinus && btnManualPlus && manualDmgVal) {
        btnManualMinus.addEventListener('click', () => {
            manualDmgBonus--;
            manualDmgVal.innerText = manualDmgBonus;
        });
        btnManualPlus.addEventListener('click', () => {
            manualDmgBonus++;
            manualDmgVal.innerText = manualDmgBonus;
        });
    }
    
    // 攻撃実行
    
    const doAttackProcess = (isPreview = false, gatlingBonus = 0, halberdBonus = 0, extraCardBonus = 0, extraCardLog = '') => {
        let hasAttackingSummons = player.deck.summons.some(s => s.stance === 'attack' || s.stance === 'both');
        
        // setCards は preview 時にも分離し、final 時にも分離する。
        // final時にはすでに preview 時点で分離されている可能性もあるが安全のため。

        const setCards = currentCombo.filter(c => c.isSetReaction);
        currentCombo = currentCombo.filter(c => !c.isSetReaction);
        
        if (currentCombo.length === 0 && !hasAttackingSummons) {
            logMsg('出すカードがありません。手札からアクションカードを選ぶか、攻撃可能な召喚ユニットを用意してください。');
            currentCombo = [...currentCombo, ...setCards];
            return;
        }

        if (isGeneralMode) {
            let logs = [];
            currentCombo.forEach(c => {
                let statVal = 0;
                let statName = 'なし';
                let passiveBonus = 0;
                
                const getPassiveBonus = (categoryFilter) => {
                    return player.deck.passives.reduce((sum, p) => {
                        if (p.isDisabled) return sum; // 無効化されている場合は加算しない
                        if (p.category.includes(categoryFilter) || p.category.includes('全て')) {
                            return sum + (p.strength || 0);
                        }
                        return sum;
                    }, 0);
                };

                if (c.category.includes('肉体')) { 
                    statVal = player.stats.body.maxVal; 
                    statName = '肉体'; 
                    passiveBonus = getPassiveBonus('肉体');
                }
                else if (c.category.includes('知性')) { 
                    statVal = player.stats.int.maxVal; 
                    statName = '知性'; 
                    passiveBonus = getPassiveBonus('知性');
                }
                else if (c.category.includes('精神')) { 
                    statVal = player.stats.men.maxVal; 
                    statName = '精神'; 
                    passiveBonus = getPassiveBonus('精神');
                }
                else if (c.category.includes('全て')) {
                    const bTotal = player.stats.body.maxVal + getPassiveBonus('肉体');
                    const iTotal = player.stats.int.maxVal + getPassiveBonus('知性');
                    const mTotal = player.stats.men.maxVal + getPassiveBonus('精神');
                    const maxTotal = Math.max(bTotal, iTotal, mTotal);
                    
                    if (maxTotal === bTotal) {
                        statVal = player.stats.body.maxVal; statName = '最大(肉体)'; passiveBonus = getPassiveBonus('肉体');
                    } else if (maxTotal === iTotal) {
                        statVal = player.stats.int.maxVal; statName = '最大(知性)'; passiveBonus = getPassiveBonus('知性');
                    } else {
                        statVal = player.stats.men.maxVal; statName = '最大(精神)'; passiveBonus = getPassiveBonus('精神');
                    }
                }
                
                const str = c.strength || 0;
                const total = statVal + str + passiveBonus;
                logs.push(`・「${c.name}」：判定結果 <b style="color:#00ffff; font-size:1.1rem;">${total}</b> （${statName} ${statVal} ＋ 強度 ${str} ＋ パッシブ補正 ${passiveBonus}）`);
                
                if (/このカードは.*?廃棄札.*?移動する/.test(c.effect)) {
                    // Preview時には移動させない
                    if (!isPreview) {
                        const discardIdx = player.deck.discard.lastIndexOf(c);
                        if (discardIdx > -1) {
                            player.deck.discard.splice(discardIdx, 1);
                            player.deck.void.push(c);
                        }
                    }
                    logs.push(`　┗「${c.name}」は効果により廃棄札に移動した。`);
                }
            });
            logMsg(`【一般判定】<br>${logs.join('<br>')}`, 'important');
            currentCombo = [...setCards]; // セットカードは維持
            updateUI();
            return;
        }
        
        // --- プレビュー時用のダミーlogMsg ---
        const originalLogMsg = logMsg;
        let tempLogs = [];
        const dummyLogMsg = (msg, type) => {
            tempLogs.push({msg, type});
        };
        const currentLogMsg = isPreview ? dummyLogMsg : originalLogMsg;
        
        const isNoReact = document.getElementById('chk-enemy-no-react')?.checked || false;
        const dmg = calculateDamageFromCards(currentCombo, player, isNoReact);
        const { toVoid } = executeCardEffects(currentCombo, player, currentLogMsg, isPreview);
        
        let nextCardBonus = 0;
        let continuousBonus = 0;
        const cardLogs = currentCombo.map((c, idx) => {
            let detail = '';
            let currentCardDmg = 0;
            
            const match = c.effect.match(/ダメージ[＋\+]([0-9０-９]+)/);
            if (match) {
                const valStr = match[1].replace(/[０-９]/g, s => String.fromCharCode(s.charCodeAt(0) - 0xFEE0));
                currentCardDmg += parseInt(valStr);
            }
            


            
            if (c.name === 'パイルバンカー' && isNoReact) {
                currentCardDmg += 9;
                detail += `（ノーリアクションボーナス＋9）`;
            }
            if (c.name === '神速領域') {
                currentCardDmg += player.initiative;
                detail += `（イニシアチブ加算ボーナス＋${player.initiative}）`;
            }
            if (c.name === 'フルスロットルチャージ') {
                if (player.initiative > 10) {
                    currentCardDmg += 3;
                    detail += `（イニシアチブ超過ボーナス＋3）`;
                }
            }
            if (c.name === 'ロックオンアサルト' && player.deck.summons.length > 0) {
                currentCardDmg += 2;
                detail += `（召喚配置ボーナス＋2 🎯任意のカードにダメージ）`;
            }
            
            if (c.name === '獣の戦意' && player.deck.summons.length > 0) {
                let maxStr = 0;
                let targetName = '';
                player.deck.summons.forEach(s => {
                    if (s.card.strength > maxStr) {
                        maxStr = s.card.strength;
                        targetName = s.card.name;
                    }
                });
                if (maxStr > 0) {
                    currentCardDmg += maxStr;
                    detail += `（召喚「${targetName}」の強度ボーナス＋${maxStr}）`;
                }
            }
            
            const voidMatch = c.effect.match(/廃棄札1枚につき.*?ダメージ.*?[＋\+](\d+)/);
            if (voidMatch) {
                const bonus = parseInt(voidMatch[1]) * player.deck.void.length;
                currentCardDmg += bonus;
                detail += `（廃棄札ボーナス＋${bonus}）`;
            }
            
            const emptyHandMatch = c.effect.match(/手札を使い切った時.*?ダメージ[＋\+](\d+)/);
            if (emptyHandMatch && player.deck.hand.length === 0) {
                const bonus = parseInt(emptyHandMatch[1]);
                currentCardDmg += bonus;
                detail += `（手札0ボーナス＋${bonus}）`;
            }
            
            const hasCyomancer = player.deck.passives.some(p => p.name === 'サイオマンサー' && !p.isDisabled);
            if (hasCyomancer && c.category.includes('精神') && c.category.includes('アクション')) {
                currentCardDmg += 1;
                detail += `（サイオマンサー＋1）`;
            }
            
            let isDamageCard = currentCardDmg > 0 || c.effect.includes('ダメージ');
            if (nextCardBonus > 0) {
                if (isDamageCard) {
                    detail += `（直前カードのボーナス＋${nextCardBonus}）`;
                    currentCardDmg += nextCardBonus;
                }
                nextCardBonus = 0; // いずれにせよボーナスは消費される
            }
            
            if (continuousBonus > 0 && isDamageCard) {
                detail += `（継続コンボボーナス＋${continuousBonus}）`;
                currentCardDmg += continuousBonus;
            }
            
                        if (c.name === 'クロス・ファイア') {
                const cfDmg = player.deck.summons.length * 3;
                detail = `（召喚連携によりダメージ＋${cfDmg}）` + detail;
            } else if (c.name === 'ロックオンアサルト' && player.deck.summons.length > 0) {
                detail = `（召喚ボーナス適用：ダメージ＋4）` + detail;
            } else if (c.name === '獣の戦意' && player.deck.summons.length > 0) {
                detail = `（召喚ボーナス適用：ダメージ＋4）` + detail;
            } else if (c.name === 'フルスロットルチャージ' && player.initiative > 10) {
                detail = `（イニシアチブボーナス適用：ダメージ＋5）` + detail;
            } else if (c.name === '神速領域') {
                detail = `（イニシアチブ加算によりダメージ＋${player.initiative}）` + detail;
            } else if (match) {
                detail = `（基本ダメージ＋${match[1]}）` + detail;
            }


            
            const nextMatch = c.effect.match(/この次のカードのダメージを[＋\+](\d+)/);
            if (nextMatch) {
                nextCardBonus += parseInt(nextMatch[1]);
                detail += `（次カードのダメージ＋${nextMatch[1]}）`;
            }
            
            const continuousMatch = c.effect.match(/コンボしたあらゆるカードのダメージが[＋\+](\d+)/);
            if (continuousMatch) {
                continuousBonus += parseInt(continuousMatch[1]);
                detail += `（これ以降のダメージに＋${continuousMatch[1]}）`;
            }
            
            if (!isDamageCard) {
                detail += `<br><span style="color:#aaa; font-size:0.8rem; margin-left:1em;">【効果】${c.effect}</span>`;
            }
            
            if (toVoid.has(idx)) detail += ` [廃棄へ]`;
            return `・「${c.name}」${detail}`;
        }).join('<br>');
        
        let summonDmg = 0;
        let summonLog = '';
        const honnouBuff = player.deck.discard.filter(c => c.name === '本能の覚醒').length * 2;
        const jusoBuff = player.deck.passives.filter(c => c.name === '獣操棍' && !c.isDisabled).length * 1;
        player.deck.summons.forEach(s => {
            if (s.stance === 'attack' || s.stance === 'both') {
                const match = s.card.effect.match(/攻(\d+)\s*[／/]\s*(?:防)?(\d+)/);
                if (match) {
                    let atk = parseInt(match[1]);
                    if (s.elementalerBuff) atk += 2 * s.elementalerBuff;
                    atk += honnouBuff + jusoBuff;
                    
                    summonDmg += atk;
                    let extraInfo = '';
                    if (s.card.name === 'サラマンダー' || s.card.name === 'ファントムレオ') {
                        extraInfo = ' <span style="color:#ffcc00; font-weight:bold;">[リアクション不可]</span>';
                    }
                    if (s.card.name === '狂雷の凶鳥') {
                        extraInfo = ' <span style="color:#ffcc00; font-weight:bold;">[リアクション不可]</span><br><span style="color:#ff5252; font-weight:bold;">※このユニットのダメージはリアクションすることができない！</span>';
                    }
                    if (s.card.name === 'フォレストコング') {
                        extraInfo = ' <span style="color:#ffcc00; font-weight:bold;">[身代わり無視／狙い撃ち]</span>';
                    }
                    if (s.card.name === 'ミストストーカー') {
                        extraInfo = ' <span style="color:#ffcc00; font-weight:bold;">[「肉体」リアクション不可]</span>';
                    }
                    if (s.card.name === 'フリップサイド・ヒュドラ') {
                        extraInfo = '<br><span style="color:#ffcc00; font-weight:bold;">※『多頭の暴虐』：任意の対象全員に4点のダメージ！</span>';
                    }
                    if (s.card.name === '泥瘴の悪鬼') {
                        extraInfo = '<br><span style="color:#ff5252; font-weight:bold;">※任意の対象全ての回収ポイントを-1する！</span>';
                    }
                    if (s.card.name === 'オートマトンタレット') {
                        extraInfo = '<br><span style="color:#ffcc00; font-weight:bold;">※このユニットの攻撃とは別に、任意の対象１体にダメージ１点を与える。</span>';
                    }
                    summonLog += `・召喚「${s.card.name}」の追撃 (＋${atk})${extraInfo}<br>`;
                }
            }
        });
        
        let totalDmg = dmg + summonDmg;
        
        // --- フックシステムの呼び出し ---
        const activeCards = [...player.deck.passives, ...player.deck.summons, ...currentCombo];
        const hookContext = triggerHook('onAttack', { 
            totalDmg: totalDmg, 
            player: player,
            logMsg: currentLogMsg,
            enemyNoReact: els.chkEnemyNoReact.checked,
            enemyOpen: els.chkEnemyOpen ? els.chkEnemyOpen.checked : false,
            currentCombo: currentCombo,
            isPreview: isPreview
        }, activeCards);
        totalDmg = hookContext.totalDmg;
        
        let manualLog = '';
        if (gatlingBonus > 0) {
            totalDmg += gatlingBonus;
            manualLog += `<br><span style="color:#ffcc00; font-weight:bold;">（ガトリングガンの追加効果！ 捨札廃棄によりダメージ ＋${gatlingBonus}）</span>`;
        }
        if (halberdBonus > 0) {
            totalDmg += halberdBonus;
            manualLog += `<br><span style="color:#ffcc00; font-weight:bold;">（ハルバードの追加効果！ 手札から捨札へ移動によりダメージ ＋${halberdBonus}）</span>`;
        }
        if (extraCardBonus > 0) {
            totalDmg += extraCardBonus;
            manualLog += extraCardLog;
        }
        if (manualDmgBonus !== 0) {
            totalDmg += manualDmgBonus;
            const sign = manualDmgBonus > 0 ? '＋' : '';
            manualLog = `<br><span style="color:#4caf50;">（味方からの効果補正 ${sign}${manualDmgBonus} を適用）</span>`;
        }

        const hasAllTarget = currentCombo.some(c => c.effect.includes('任意の対象全て') || c.effect.includes('任意の対象すべて'));
        const targetLog = hasAllTarget ? '<br><span style="color:#ffcc00; font-weight:bold;">【任意の対象すべてへの攻撃！】</span>' : '';

        const finalMsg = `使用カード:<br>${cardLogs}<br>${summonLog}コンボ発動！ 合計 <span class="damage">${totalDmg}</span> のダメージを与えた！${targetLog}${manualLog}`;

        if (isPreview) {
            // プレビュー時の処理：ログだけ流してモーダルを開く
            originalLogMsg(`【攻撃仮計算】<br>${finalMsg}`, 'important');
            
            // 効果ログなども出力する
            tempLogs.forEach(l => {
                originalLogMsg(`【仮効果】${l.msg}`, l.type);
            });
            
            // モーダルのリスト生成
            els.attackConfirmList.innerHTML = '';
            currentCombo.forEach((c, idx) => {
                const div = document.createElement('div');
                div.style.background = '#333';
                div.style.padding = '8px';
                div.style.marginBottom = '5px';
                div.style.borderRadius = '4px';
                div.style.display = 'flex';
                div.style.justifyContent = 'space-between';
                div.style.alignItems = 'center';
                
                const nameSpan = document.createElement('span');
                nameSpan.innerText = c.name;
                
                const select = document.createElement('select');
                select.className = 'confirm-action-select';
                select.dataset.idx = idx;
                select.innerHTML = `
                    <option value="normal">通常処理（効果通り）</option>
                    <option value="hand">手札に戻す（無効化等）</option>
                    <option value="discard">捨札にする</option>
                    <option value="void">廃棄札にする</option>
                `;
                
                div.appendChild(nameSpan);
                div.appendChild(select);
                els.attackConfirmList.appendChild(div);
            });
            
            // ガトリングガンの追加UI
            const hasGatling = player.deck.passives.some(p => p.name === 'ガトリングガン' && !p.isDisabled);
            if (hasGatling) {
                const gatlingDiv = document.createElement('div');
                gatlingDiv.style.marginTop = '15px';
                gatlingDiv.style.padding = '10px';
                gatlingDiv.style.border = '1px solid #ffcc00';
                gatlingDiv.style.borderRadius = '5px';
                gatlingDiv.innerHTML = `<h3 style="color:#ffcc00; margin-top:0; margin-bottom:10px; font-size:1rem;">【ガトリングガン】追加効果</h3>
                                        <p style="font-size:0.8rem; margin-bottom:10px;">捨札を廃棄して追加ダメージ（1枚につき＋3）</p>`;
                
                const discardListDiv = document.createElement('div');
                discardListDiv.style.maxHeight = '100px';
                discardListDiv.style.overflowY = 'auto';
                discardListDiv.style.background = '#222';
                discardListDiv.style.padding = '5px';
                
                const pureDiscard = player.deck.discard.filter(c => !currentCombo.includes(c));
                
                if (pureDiscard.length === 0) {
                    discardListDiv.innerHTML = '<span style="color:#aaa; font-size:0.8rem;">現在、廃棄できる捨札はありません。</span>';
                } else {
                    pureDiscard.forEach((c) => {
                        const label = document.createElement('label');
                        label.style.display = 'block';
                        label.style.fontSize = '0.9rem';
                        label.style.marginBottom = '3px';
                        
                        const cb = document.createElement('input');
                        cb.type = 'checkbox';
                        cb.className = 'gatling-discard-cb';
                        cb.dataset.idx = player.deck.discard.indexOf(c);
                        
                        label.appendChild(cb);
                        label.appendChild(document.createTextNode(' ' + c.name));
                        discardListDiv.appendChild(label);
                    });
                }
                
                gatlingDiv.appendChild(discardListDiv);
                els.attackConfirmList.appendChild(gatlingDiv);
            }
            
            // ハルバードの追加UI
            const hasHalberd = player.deck.passives.some(p => p.name === 'ハルバード' && !p.isDisabled);
            if (hasHalberd) {
                const halberdDiv = document.createElement('div');
                halberdDiv.style.marginTop = '15px';
                halberdDiv.style.padding = '10px';
                halberdDiv.style.border = '1px solid #ffcc00';
                halberdDiv.style.borderRadius = '5px';
                halberdDiv.innerHTML = `<h3 style="color:#ffcc00; margin-top:0; margin-bottom:10px; font-size:1rem;">【ハルバード】追加効果</h3>
                                        <p style="font-size:0.8rem; margin-bottom:10px;">手札を捨札にして追加ダメージ（1枚につき＋3＋移動したカードの強度）</p>`;
                
                const handListDiv = document.createElement('div');
                handListDiv.style.maxHeight = '100px';
                handListDiv.style.overflowY = 'auto';
                handListDiv.style.background = '#222';
                handListDiv.style.padding = '5px';
                
                if (player.deck.hand.length === 0) {
                    handListDiv.innerHTML = '<span style="color:#aaa; font-size:0.8rem;">現在、捨札にできる手札はありません。</span>';
                } else {
                    player.deck.hand.forEach((c, hIdx) => {
                        const label = document.createElement('label');
                        label.style.display = 'block';
                        label.style.fontSize = '0.9rem';
                        label.style.marginBottom = '3px';
                        
                        const cb = document.createElement('input');
                        cb.type = 'checkbox';
                        cb.className = 'halberd-hand-cb';
                        cb.dataset.idx = hIdx;
                        
                        const strVal = c.strength || 0;
                        label.appendChild(cb);
                        label.appendChild(document.createTextNode(` ${c.name}（強度+${strVal} → ダメージ+${3 + strVal}）`));
                        handListDiv.appendChild(label);
                    });
                }
                
                halberdDiv.appendChild(handListDiv);
                els.attackConfirmList.appendChild(halberdDiv);
            }

            // 『バーンアウト』の追加UI（能力値を1点減少し、減った点数をダメージに上乗せ）
            if (currentCombo.some(c => c.name === '『バーンアウト』')) {
                const burnoutDiv = document.createElement('div');
                burnoutDiv.style.marginTop = '15px';
                burnoutDiv.style.padding = '10px';
                burnoutDiv.style.border = '1px solid #ff7043';
                burnoutDiv.style.borderRadius = '5px';
                burnoutDiv.innerHTML = `<h3 style="color:#ff7043; margin-top:0; margin-bottom:8px; font-size:1rem;">【『バーンアウト』】追加効果</h3>
                                        <p style="font-size:0.8rem; margin-bottom:8px;">能力値を1点減少すると、その能力値の減った点数（最大値−減少後現在値）をダメージに上乗せします。</p>`;
                const statOpts = [
                    { key: '', label: '能力値を減少させない（追加＋0）' },
                    { key: 'body', label: `肉体（現在:${player.stats.body.currentVal}/${player.stats.body.maxVal} → 減少後上乗せ＋${player.stats.body.maxVal - Math.max(0, player.stats.body.currentVal - 1)}）`, disabled: player.stats.body.currentVal <= 0 },
                    { key: 'int', label: `知性（現在:${player.stats.int.currentVal}/${player.stats.int.maxVal} → 減少後上乗せ＋${player.stats.int.maxVal - Math.max(0, player.stats.int.currentVal - 1)}）`, disabled: player.stats.int.currentVal <= 0 },
                    { key: 'men', label: `精神（現在:${player.stats.men.currentVal}/${player.stats.men.maxVal} → 減少後上乗せ＋${player.stats.men.maxVal - Math.max(0, player.stats.men.currentVal - 1)}）`, disabled: player.stats.men.currentVal <= 0 }
                ];
                statOpts.forEach((opt, i) => {
                    const label = document.createElement('label');
                    label.style.display = 'block';
                    label.style.fontSize = '0.85rem';
                    label.style.marginBottom = '4px';
                    if (opt.disabled) label.style.opacity = '0.45';
                    const rb = document.createElement('input');
                    rb.type = 'radio';
                    rb.name = 'burnout-stat-radio';
                    rb.value = opt.key;
                    if (i === 0) rb.checked = true;
                    if (opt.disabled) rb.disabled = true;
                    label.appendChild(rb);
                    label.appendChild(document.createTextNode(' ' + opt.label));
                    burnoutDiv.appendChild(label);
                });
                els.attackConfirmList.appendChild(burnoutDiv);
            }

            // 『約束された呪い』の追加UI（捨札で持続効果を発揮するカードを廃棄してダメージ＋2×枚数）
            if (currentCombo.some(c => c.name === '『約束された呪い』')) {
                const curseDiv = document.createElement('div');
                curseDiv.style.marginTop = '15px';
                curseDiv.style.padding = '10px';
                curseDiv.style.border = '1px solid #ba68c8';
                curseDiv.style.borderRadius = '5px';
                curseDiv.innerHTML = `<h3 style="color:#ba68c8; margin-top:0; margin-bottom:8px; font-size:1rem;">【『約束された呪い』】追加効果</h3>
                                      <p style="font-size:0.8rem; margin-bottom:8px;">捨札にある持続効果カードを廃棄札へ移動するごとにダメージ＋2（リアクション不可）</p>`;
                const listDiv = document.createElement('div');
                listDiv.style.maxHeight = '100px';
                listDiv.style.overflowY = 'auto';
                listDiv.style.background = '#222';
                listDiv.style.padding = '5px';
                const persistDiscards = player.deck.discard.filter(c => !currentCombo.includes(c) && (c.effect.includes('捨札にある間') || c.effect.includes('捨て札にある間') || c.effect.includes('場にあるかぎり')));
                if (persistDiscards.length === 0) {
                    listDiv.innerHTML = '<span style="color:#aaa; font-size:0.8rem;">捨札に持続効果を持つカードはありません。</span>';
                } else {
                    persistDiscards.forEach((c) => {
                        const label = document.createElement('label');
                        label.style.display = 'block';
                        label.style.fontSize = '0.9rem';
                        label.style.marginBottom = '3px';
                        const cb = document.createElement('input');
                        cb.type = 'checkbox';
                        cb.className = 'promised-curse-cb';
                        cb.dataset.idx = player.deck.discard.indexOf(c);
                        label.appendChild(cb);
                        label.appendChild(document.createTextNode(' ' + c.name + '（廃棄で＋2）'));
                        listDiv.appendChild(label);
                    });
                }
                curseDiv.appendChild(listDiv);
                els.attackConfirmList.appendChild(curseDiv);
            }
            
            els.attackConfirmModal.classList.remove('hidden');
            currentCombo = [...currentCombo, ...setCards]; // セットカードを一時的に戻す
            return;
        }

        // --- 確定時 (isPreview === false) の処理 ---
        const isChiyuBullet = currentCombo.some(c => c.name === '治癒魔弾');
        if (isChiyuBullet) {
            originalLogMsg(`使用カード:<br>${cardLogs}<br><span style="color:#66ff99; font-weight:bold;">【治癒魔弾】（コンボ不可・軽減不可）<br>ダメージ（${totalDmg}点）を与える代わりに、対象の捨札・廃棄札から合計コスト <b>${totalDmg}</b> までを対象の山札へと戻してください！</span>${manualLog}`, 'important');
            tempLogs.forEach(l => {
                originalLogMsg(l.msg, l.type);
            });
        } else {
            originalLogMsg(finalMsg, 'important');
            tempLogs.forEach(l => {
                originalLogMsg(l.msg, l.type);
            });
            showDamagePopup(totalDmg);
            enemyHp -= totalDmg;
        }
        
        // 攻撃実行後、チェックボックスをリセット
        els.chkEnemyNoReact.checked = false;
        
        if (manualDmgBonus !== 0) {
            manualDmgBonus = 0;
            if (manualDmgVal) manualDmgVal.innerText = manualDmgBonus;
        }
        
        if (totalDmg > 0) {
            if (currentCombo.some(c => c.name === 'サンダーボルト')) {
                originalLogMsg(`【サンダーボルト】ダメージを与えた！<br><span style="color:#ffcc00; font-size:0.8rem;">対象の任意の手札一枚を選び、コストよりもこのダメージ（${totalDmg}）が高ければそのカードを捨札へと移動してください。</span>`, 'damage');
            }
        }
        
        const finalizeAttackCombo = (savedCardIdx = -1) => {
            currentCombo.forEach((card, idx) => {
                if (idx === savedCardIdx) {
                    const discardIdx = player.deck.discard.lastIndexOf(card);
                    if (discardIdx > -1) {
                        player.deck.discard.splice(discardIdx, 1);
                        player.deck.hand.push(card);
                        originalLogMsg(`【残心】の効果で「${card.name}」を手札に戻しました。`, 'important');
                    }
                    return;
                }
                
                if (card._kagejinUsed) {
                    const discardIdx = player.deck.discard.lastIndexOf(card);
                    if (discardIdx > -1) {
                        player.deck.discard.splice(discardIdx, 1);
                        player.deck.void.push(card);
                        originalLogMsg(`「${card.name}」はリアクション無効化の代償として廃棄札に移動した。`);
                    }
                    delete card._kagejinUsed;
                    return;
                }

                if (card._fromDiscard) {
                    const discardIdx = player.deck.discard.lastIndexOf(card);
                    if (discardIdx > -1) {
                        player.deck.discard.splice(discardIdx, 1);
                        player.deck.void.push(card);
                        originalLogMsg(`「${card.name}」は捨札から使用されたため廃棄札に移動した。`);
                    }
                    delete card._fromDiscard;
                    return;
                }
                
                if (card.category.includes('召喚') || card.effect.includes('召喚・攻') || card.effect.includes('召喚　攻') || card.effect.includes('召喚 攻')) {
                    const discardIdx = player.deck.discard.lastIndexOf(card);
                    if (discardIdx > -1) {
                        player.deck.discard.splice(discardIdx, 1);
                        const initStance = (card.effect.includes('攻撃行動を行わない') || card.name === 'セントリードローン') ? 'defend' : (card.effect.includes('このユニットは1ターンの間に攻撃と防御を1回ずつ行うことができる') ? 'both' : 'attack');
                        player.deck.summons.push({ card: card, stance: initStance });
                        if (card.name === 'ウィスプ') {
                            const drawn = player.deck.draw(1);
                            if (drawn > 0) logMsg(`【ウィスプ】召喚時効果：山札からカードを1枚引いた！`, 'important');
                        }
                        if (card.name === 'ケットシー') {
                            const drawn = player.deck.draw(2);
                            if (drawn > 0) logMsg(`【ケットシー】召喚時効果：山札からカードを${drawn}枚引いた！`, 'important');
                        }
                    }
                    return;
                }
                
                if (/このカードは.*?廃棄札.*?移動する/.test(card.effect) || card.effect.includes('このカードを廃棄札におく')) {
                    const discardIdx = player.deck.discard.lastIndexOf(card);
                    if (discardIdx > -1) {
                        player.deck.discard.splice(discardIdx, 1);
                        player.deck.void.push(card);
                        originalLogMsg(`「${card.name}」は使用されたため廃棄札に移動した。`);
                    }
                    return;
                }
                
                if (toVoid.has(idx)) {
                    const discardIdx = player.deck.discard.lastIndexOf(card);
                    if (discardIdx > -1) {
                        player.deck.discard.splice(discardIdx, 1);
                        player.deck.void.push(card);
                    }
                }
            });
            
            const hasChosoku = currentCombo.some(c => c.name === '超速判断' || c.effect.includes('捨札からコスト3以下のカードを1枚引く'));
            if (hasChosoku) {
                window.dispatchEvent(new CustomEvent('requestRecoverCard', {
                    detail: {
                        filterFunc: c => c.cost <= 3 && !currentCombo.includes(c),
                        title: "超速判断の効果",
                        desc: "捨札からコスト3以下のカードを1枚引きます。",
                        onSelect: (card) => {
                            player.deck.hand.push(card);
                            originalLogMsg(`【超速判断】捨札から「${card.name}」を手札に加えました。`);
                        },
                        playerObj: player
                    }
                }));
            }
            
            
            // マナパージのデバフログ
            const hasPurge = currentCombo.some(c => c.name === '『マナパージ』');
            if (hasPurge) {
                originalLogMsg(`【『マナパージ』のデバフ効果】<br><span style="color:#ffcc00; font-weight:bold;">この攻撃でダメージを受けた対象は、現在配置している「すべてのパッシブカード」を裏返し（無効化）にしなければならない！</span><br><span style="color:#aaa; font-size:0.8rem;">※裏返されたパッシブは、パッシブ名の横にある「裏返し」チェックを手動で付けてください。次のラウンドから毎ターン1枚ずつ表に戻せます。</span>`, 'important');
            }
            
            // アニマドレインの回収案内ログ
            const hasAnima = currentCombo.some(c => c.name === '『アニマドレイン』');
            if (hasAnima) {
                originalLogMsg(`【『アニマドレイン』の回収効果】<br><span style="color:#ffcc00; font-weight:bold;">相手がこの攻撃に対して「リアクション」を使用した場合、相手が使用したカードと同じコストまでのカードを1枚、自分の捨札から手札に戻すことができる！</span><br><span style="color:#aaa; font-size:0.8rem;">※通信対戦ではないため、相手のリアクションを確認後、画面下部の「捨札確認」から手動で回収を行ってください。</span>`, 'important');
            }

            currentCombo = [...setCards];
            updateUI();
        };

        const zanshinCardIdx = currentCombo.findIndex(c => c.name === '残心');
        if (zanshinCardIdx !== -1) {
            let options = currentCombo.map(c => c.name);
            options.push('戻さない');
            window.dispatchEvent(new CustomEvent('requestRecoverCard', {
                detail: {
                    filterFunc: c => currentCombo.includes(c),
                    title: "残心の効果",
                    desc: "このコンボで使用したカードのうち1枚を手札に戻すことができます。",
                    onSelect: (card) => {
                        const idx = currentCombo.indexOf(card);
                        finalizeAttackCombo(idx);
                    },
                    onSkip: () => {
                        finalizeAttackCombo(-1);
                    },
                    playerObj: player
                }
            }));
        } else {
            finalizeAttackCombo();
        }
    };

    els.btnAttack.addEventListener('click', () => {
        doAttackProcess(true);
    });

    if (els.btnSummonOnly) {
        els.btnSummonOnly.addEventListener('click', () => {
            const summonsToDeploy = currentCombo.filter(c => c.category.includes('召喚') || c.effect.includes('召喚・攻') || c.effect.includes('召喚　攻') || c.effect.includes('召喚 攻'));
            
            if (summonsToDeploy.length === 0) {
                alert('発動中のカード（コンボエリア）に召喚ユニットがありません。');
                return;
            }

            // コンボから召喚カードを取り除く
            currentCombo = currentCombo.filter(c => !summonsToDeploy.includes(c));
            
            // 盤面に配置
            let deployedNames = [];
            summonsToDeploy.forEach(card => {
                const discardIdx = player.deck.discard.lastIndexOf(card);
                if (discardIdx > -1) {
                    player.deck.discard.splice(discardIdx, 1);
                    const initStance = (card.effect.includes('攻撃行動を行わない') || card.name === 'セントリードローン') ? 'defend' : (card.effect.includes('このユニットは1ターンの間に攻撃と防御を1回ずつ行うことができる') ? 'both' : 'attack');
                    player.deck.summons.push({ card: card, stance: initStance, hasAttacked: false, hasDefended: false });
                    deployedNames.push(card.name);
                    
                    if (card.name === 'ウィスプ') {
                        const drawn = player.deck.draw(1);
                        if (drawn > 0) logMsg(`【ウィスプ】召喚時効果：山札からカードを1枚引いた！`, 'important');
                    }
                    if (card.name === 'ケットシー') {
                        const drawn = player.deck.draw(2);
                        if (drawn > 0) logMsg(`【ケットシー】召喚時効果：山札からカードを${drawn}枚引いた！`, 'important');
                    }
                }
            });
            
            if (deployedNames.length > 0) {
                logMsg(`【召喚配置】「${deployedNames.join('」、「')}」を場に配置しました！`, 'important');
            }
            updateUI();
        });
    }

    if (els.btnConfirmAttackFinal) {
        els.btnConfirmAttackFinal.addEventListener('click', () => {
            els.attackConfirmModal.classList.add('hidden');
            
            // モーダルでの選択を適用する
            const selects = els.attackConfirmList.querySelectorAll('.confirm-action-select');
            
            // setCards は除外して処理するため分離

            const setCards = currentCombo.filter(c => c.isSetReaction);
            let activeCards = currentCombo.filter(c => !c.isSetReaction);
            
            // 後ろから削除していくとインデックスがずれないが、直接 splice などで処理する
            // 選択されたアクションを適用
            let finalActiveCards = [];
            
            selects.forEach(sel => {
                const idx = parseInt(sel.dataset.idx);
                const action = sel.value;
                const card = activeCards[idx];
                if (!card) return;
                
                if (action === 'normal') {
                    finalActiveCards.push(card);
                } else {
                    // discard から取り出す
                    const discardIdx = player.deck.discard.lastIndexOf(card);
                    if (discardIdx > -1) {
                        player.deck.discard.splice(discardIdx, 1);
                    }
                    
                    if (action === 'hand') {
                        player.deck.hand.push(card);
                        logMsg(`「${card.name}」は妨害により手札に戻りました。（コストは自動回復しません）`);
                    } else if (action === 'discard') {
                        player.deck.discard.push(card);
                        logMsg(`「${card.name}」は効果により捨札になりました。`);
                    } else if (action === 'void') {
                        player.deck.void.push(card);
                        logMsg(`「${card.name}」は効果により廃棄札になりました。`);
                    }
                }
            });
            
            let gatlingBonus = 0;
            let halberdBonus = 0;
            
            // ハルバードの処理 (インデックスがずれないよう降順処理)
            const halberdChecks = els.attackConfirmList.querySelectorAll('.halberd-hand-cb:checked');
            if (halberdChecks.length > 0) {
                const idxsToRemove = Array.from(halberdChecks).map(cb => parseInt(cb.dataset.idx, 10)).sort((a,b) => b-a);
                let movedStrengthSum = 0;
                idxsToRemove.forEach(idx => {
                    const card = player.deck.hand.splice(idx, 1)[0];
                    if (!card) return;
                    const strVal = card.strength || 0;
                    movedStrengthSum += strVal;
                    player.deck.discard.push(card);
                    logMsg(`【ハルバード】追加効果により手札の「${card.name}」（強度+${strVal}）を捨札にした！（＋${3 + strVal}）`);
                });
                halberdBonus = (idxsToRemove.length * 3) + movedStrengthSum;
            }

            const gatlingChecks = els.attackConfirmList.querySelectorAll('.gatling-discard-cb:checked');
            if (gatlingChecks.length > 0) {
                const idxsToRemove = Array.from(gatlingChecks).map(cb => parseInt(cb.dataset.idx)).sort((a,b) => b-a);
                idxsToRemove.forEach(idx => {
                    const card = player.deck.discard.splice(idx, 1)[0];
                    player.deck.void.push(card);
                    logMsg(`【ガトリングガン】追加効果により「${card.name}」を捨札から廃棄札に移動した！`);
                });
                gatlingBonus = idxsToRemove.length * 3;
            }

            let extraCardBonus = 0;
            let extraCardLog = '';

            // 『バーンアウト』の確定処理
            const burnoutSelected = els.attackConfirmList.querySelector('input[name="burnout-stat-radio"]:checked');
            if (burnoutSelected && burnoutSelected.value) {
                const statKey = burnoutSelected.value;
                const statObj = player.stats[statKey];
                if (statObj && statObj.currentVal > 0) {
                    statObj.currentVal--;
                    const lostVal = Math.max(0, statObj.maxVal - statObj.currentVal);
                    extraCardBonus += lostVal;
                    extraCardLog += `<br><span style="color:#ff7043; font-weight:bold;">（『バーンアウト』追加効果！ ${statObj.name}を1減少し、欠損点数 ＋${lostVal} を上乗せ！）</span>`;
                }
            }

            // 『約束された呪い』の確定処理
            const curseChecks = els.attackConfirmList.querySelectorAll('.promised-curse-cb:checked');
            if (curseChecks.length > 0) {
                const idxsToVoid = Array.from(curseChecks).map(cb => parseInt(cb.dataset.idx, 10)).sort((a, b) => b - a);
                let voidedCount = 0;
                idxsToVoid.forEach(idx => {
                    const card = player.deck.discard.splice(idx, 1)[0];
                    if (card) {
                        player.deck.void.push(card);
                        voidedCount++;
                        logMsg(`【『約束された呪い』】持続カード「${card.name}」を廃棄札へ移動した！`);
                    }
                });
                if (voidedCount > 0) {
                    const curseBonus = voidedCount * 2;
                    extraCardBonus += curseBonus;
                    extraCardLog += `<br><span style="color:#ba68c8; font-weight:bold;">（『約束された呪い』追加効果！ ${voidedCount}枚廃棄によりダメージ ＋${curseBonus}・リアクション不可）</span>`;
                }
            }

            // 新しい currentCombo で final 処理を実行
            currentCombo = [...finalActiveCards, ...setCards];
            
            // 通常の攻撃処理（確定版）を呼び出す
            doAttackProcess(false, gatlingBonus, halberdBonus, extraCardBonus, extraCardLog);
        });
    }

    if (els.btnCancelAttackConfirm) {
        els.btnCancelAttackConfirm.addEventListener('click', () => {
            els.attackConfirmModal.classList.add('hidden');
            logMsg('攻撃をキャンセルしました。手札やコンボの状態はそのままです。');
            updateUI();
        });
    }

    // 防御/被弾（リアクション）
    let pendingDamage = 0;
    let isGuardStanceActive = false; // ガードスタンスの状態を保持
    
    // --- リアクションモーダル用変数 ---
    let pendingInputDmg = 0;
    const reactionModal = document.getElementById('reaction-modal');
    const reactionList = document.getElementById('reaction-list');
    const reactionComboCount = document.getElementById('reaction-combo-count');
    const btnReactionDone = document.getElementById('btn-reaction-done');

    function updateReactionModalUI() {
        const dmgLabel = document.getElementById('reaction-pending-dmg');
        if (dmgLabel) dmgLabel.innerText = pendingInputDmg;

        reactionList.innerHTML = '';
        reactionComboCount.innerText = currentCombo.length;
        
        // 手札のリアクションカード
        const hasLightning = currentCombo.some(c => c.name === 'ライトニングランス');
        const reactionCards = player.deck.hand.map((c, i) => ({ card: c, originalIndex: i }))
                                             .filter(item => item.card.category.includes('リアクション') || (hasLightning && item.card.category.includes('アクション')));
        
        // 闘禅一致でセット済みのカード（currentCombo内のisSetReaction）
        const setCards = currentCombo.map((c, i) => ({ card: c, comboIndex: i }))
                                     .filter(item => item.card.isSetReaction && !item.card._addedToReaction);

        if (reactionCards.length === 0 && setCards.length === 0) {
            reactionList.innerHTML = '<span style="color:#555; font-size:0.75rem;">手札にリアクションカードはありません</span>';
            return;
        }

        // 手札のリアクションカードを表示
        reactionCards.forEach(item => {
            const cardDiv = document.createElement('div');
            cardDiv.className = 'card-item';
            cardDiv.innerHTML = `<strong>${item.card.name}</strong><br><small>コスト:${item.card.cost}</small>`;
            cardDiv.onclick = () => {
                const c = player.deck.hand[item.originalIndex];
                // 『静かなる福音』は『アポクリファ』配置時のみ使用可能
                if (c.name === '『静かなる福音』') {
                    const hasApocrypha = player.deck.passives.some(p => p.name === '『アポクリファ』' && !p.isDisabled);
                    if (!hasApocrypha) {
                        alert('【使用不可】『静かなる福音』は『アポクリファ』を配置していない場合、使用できません。');
                        return;
                    }
                }
                // 『超強化』は『スティグマ』配置時のみ使用可能
                if (c.name === '『超強化』') {
                    const hasStigma = player.deck.passives.some(p => p.name === '『スティグマ』' && !p.isDisabled);
                    if (!hasStigma) {
                        alert('【使用不可】『超強化』は『スティグマ』を配置していない場合、使用できません。');
                        return;
                    }
                }
                // 『眠りの粉末』は場に召喚ユニットがいる間のみ使用可能
                if (c.name === '『眠りの粉末』') {
                    if (player.deck.summons.length === 0) {
                        alert('【使用不可】『眠りの粉末』は場に召喚ユニットがいる間のみ使用可能です。');
                        return;
                    }
                }
                player.deck.hand.splice(item.originalIndex, 1);
                player.deck.discard.push(c);
                currentCombo.push(c);
                logMsg(`「${c.name}」をリアクションとして場に出した！`);

                if (c.name === '『戒めの鎖』') {
                    logMsg(`【『戒めの鎖』】<span style="color:#ffcc00; font-weight:bold;">コスト3以下の対象のカードを使用できなくします（場/捨札にあるかぎり持続）。</span>`, 'important');
                }
                if (c.name === '『眠りの粉末』') {
                    logMsg(`【『眠りの粉末』】<span style="color:#ffcc00; font-weight:bold;">対象の能力値を-2扱いします（※ダメージを受けるときの軽減には影響しません）。</span>`, 'important');
                }

                // ドリフトヴェイド：リアクション選択時に敵のイニシアチブを入力
                if (c.name === 'ドリフトヴェイド') {
                    let def = 3;
                    const enemyInitStr = prompt(`【ドリフトヴェイド】の効果：\n攻撃してきた敵のイニシアチブを入力してください。\n（自分のイニシアチブ ${player.initiative} との差分が軽減値に加算されます）`, "0");
                    if (enemyInitStr !== null) {
                        const cleanStr = enemyInitStr.replace(/[０-９]/g, s => String.fromCharCode(s.charCodeAt(0) - 0xFEE0));
                        const enemyInit = parseInt(cleanStr) || 0;
                        const diff = Math.abs(enemyInit - player.initiative);
                        def += diff;
                        logMsg(`【ドリフトヴェイド】基本軽減3 ＋ イニシアチブ差分${diff} ＝ 合計軽減 <b>${def}</b>`, 'important');
                    }
                    c._driftDef = def;
                }

                // インターセプト：手札の魔弾カードを選択して捨札へ移動し、そのダメージ分を軽減
                if (c.name === 'インターセプト') {
                    const bulletCandidates = player.deck.hand
                        .map((hc, hi) => ({ card: hc, handIdx: hi }))
                        .filter(entry => entry.card.effect.includes('弾丸') || entry.card.name.includes('魔弾'));

                    if (bulletCandidates.length === 0) {
                        c._interceptDef = 0;
                        c._interceptBulletName = '';
                        logMsg(`【インターセプト】手札に魔弾のカードがないため、軽減値は 0 です。`);
                    } else {
                        c._interceptDef = 0;
                        c._interceptBulletName = '';
                        const overlay = document.createElement('div');
                        overlay.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.8); display:flex; justify-content:center; align-items:center; z-index:10050; padding:16px; box-sizing:border-box;';
                        const box = document.createElement('div');
                        box.style.cssText = 'background:#222; border:1px solid #66a3ff; border-radius:10px; padding:18px; width:100%; max-width:340px; text-align:center;';
                        box.innerHTML = `<h3 style="color:#66a3ff; margin:0 0 8px 0; font-size:1.05rem;">【インターセプト】使用する魔弾を選択</h3>
                                         <p style="color:#ccc; font-size:0.8rem; margin:0 0 12px 0;">選択した魔弾は捨札へ移動し、そのダメージ分を軽減します。</p>`;

                        bulletCandidates.forEach(entry => {
                            const bulletDmg = calculateDamageFromCards([entry.card], player);
                            const btn = document.createElement('button');
                            btn.className = 'btn btn-primary';
                            btn.style.cssText = 'display:block; width:100%; padding:10px; margin-bottom:8px; font-size:0.9rem;';
                            btn.innerText = `${entry.card.name}（軽減 ${bulletDmg}点）`;
                            btn.addEventListener('click', () => {
                                const curIdx = player.deck.hand.indexOf(entry.card);
                                if (curIdx > -1) {
                                    player.deck.hand.splice(curIdx, 1);
                                    player.deck.discard.push(entry.card);
                                }
                                c._interceptDef = bulletDmg;
                                c._interceptBulletName = entry.card.name;
                                logMsg(`【インターセプト】手札の「${entry.card.name}」を捨札へ移動し、ダメージ軽減 <b>${bulletDmg}</b> 点を適用！`, 'important');
                                if (overlay.parentNode) document.body.removeChild(overlay);
                                updateUI();
                                updateReactionModalUI();
                            });
                            box.appendChild(btn);
                        });

                        const cancelBtn = document.createElement('button');
                        cancelBtn.className = 'btn btn-secondary';
                        cancelBtn.style.cssText = 'display:block; width:100%; padding:8px; margin-top:4px; font-size:0.85rem;';
                        cancelBtn.innerText = '魔弾を使用しない（軽減 0）';
                        cancelBtn.addEventListener('click', () => {
                            if (overlay.parentNode) document.body.removeChild(overlay);
                        });
                        box.appendChild(cancelBtn);

                        overlay.appendChild(box);
                        document.body.appendChild(overlay);
                    }
                }

                if (c.name === '錬成壁') {
                    if (player.deck.mountain.length > 0) {
                        const drawnCard = player.deck.mountain.shift();
                        player.deck.hand.push(drawnCard);
                        const oldDmg = pendingInputDmg;
                        pendingInputDmg = Math.max(0, pendingInputDmg - drawnCard.cost);
                        if (els.incomingDmg) els.incomingDmg.value = pendingInputDmg; // メイン画面の入力欄も同期
                        logMsg(`【錬成壁】山札から「${drawnCard.name}」を引いた！<br>現在の被ダメージを <b>${drawnCard.cost}</b> 点軽減！（残り: ${pendingInputDmg}）`, 'important');
                    } else {
                        logMsg(`【錬成壁】効果不発：山札がありませんでした。`);
                    }
                }

                updateUI();
                updateReactionModalUI(); // 再描画
            };
            reactionList.appendChild(cardDiv);
        });

        // 闘禅一致のセットカードを表示（黄色で区別）
        setCards.forEach(item => {
            const cardDiv = document.createElement('div');
            cardDiv.className = 'card-item';
            cardDiv.style.borderColor = '#ffcc00';
            cardDiv.innerHTML = `<strong><span style="color:#ffcc00;">[闘禅一致]</span> ${item.card.name}</strong><br><small>コスト:${item.card.cost} ― ${item.card.effect}</small>`;
            cardDiv.onclick = () => {
                // セットカードはすでにcurrentComboにあるので、リアクションとして使用済みにマーク
                item.card._addedToReaction = true;
                logMsg(`「${item.card.name}」を闘禅一致のリアクションとして発動準備！`);

                if (item.card.name === '錬成壁') {
                    if (player.deck.mountain.length > 0) {
                        const drawnCard = player.deck.mountain.shift();
                        player.deck.hand.push(drawnCard);
                        const oldDmg = pendingInputDmg;
                        pendingInputDmg = Math.max(0, pendingInputDmg - drawnCard.cost);
                        if (els.incomingDmg) els.incomingDmg.value = pendingInputDmg;
                        logMsg(`【錬成壁(闘禅)】山札から「${drawnCard.name}」を引いた！<br>現在の被ダメージを <b>${drawnCard.cost}</b> 点軽減！（残り: ${pendingInputDmg}）`, 'important');
                    } else {
                        logMsg(`【錬成壁(闘禅)】効果不発：山札がありませんでした。`);
                    }
                }

                updateUI();
                updateReactionModalUI(); // 再描画
            };
            reactionList.appendChild(cardDiv);
        });
    }
    let pendingIgnoreDef = false;

    function openReactionModal(dmg, ignoreDef) {
        pendingInputDmg = dmg;
        pendingIgnoreDef = ignoreDef;
        updateReactionModalUI();
        reactionModal.classList.remove('hidden');
    }

    btnReactionDone.addEventListener('click', () => {
        reactionModal.classList.add('hidden');
        processReaction(pendingInputDmg, pendingIgnoreDef);
    });

    function processReaction(inputDmg, ignoreDef = false) {
        // ノームの廃棄・無効化チェック
        let nohmBlocked = false;
        const nohmIdx = player.deck.summons.findIndex(s => s.card.name === 'ノーム');
        if (nohmIdx > -1) {
            const doNohmBlock = confirm(`【ノーム】が場にいます。\nノームを廃棄して、今回の攻撃によるダメージを15点軽減しますか？`);
            if (doNohmBlock) {
                const nohmCard = player.deck.summons[nohmIdx].card;
                player.deck.summons.splice(nohmIdx, 1);
                player.deck.void.push(nohmCard); handleSummonVoided(player, nohmCard);
                nohmBlocked = true;
            }
        }
        
        // ガードスタンス発動チェック
        if (!ignoreDef && currentCombo.some(c => c.effect.includes('その後ダメージを受けるカードがコスト以下のダメージの場合は、ダメージを受けない'))) {
            isGuardStanceActive = true;
        }
        
        const defense = calculateDefenseFromCards(currentCombo, player);
        const { toVoid } = executeCardEffects(currentCombo, player, logMsg);
        
        // --- ライトニングランスの反撃判定 ---
        let lightningMsg = '';
        const hasLightningLance = currentCombo.some(c => c.name === 'ライトニングランス');
        if (hasLightningLance) {
            let totalLightningDmg = calculateDamageFromCards(currentCombo, player);
            const hookContext = triggerHook('onAttack', {
                totalDmg: totalLightningDmg,
                logMsg: () => {}, // プレビューではないが一旦ログは無視するか、必要なら入れる
                player,
                enemyOpen: els.chkEnemyOpen ? els.chkEnemyOpen.checked : false,
                currentCombo
            }, [...player.deck.passives, ...player.deck.summons]);
            totalLightningDmg = hookContext.totalDmg;
            
            if (totalLightningDmg > inputDmg) {
                lightningMsg = `<br><span style="color:#00ffff; font-weight:bold;">【ライトニングランス】攻撃ダメージ（${inputDmg}）を上回るコンボダメージ（${totalLightningDmg}）を出したため、相手の攻撃を完全に失敗させ、対象に ${totalLightningDmg} 点のダメージを与えた！</span>`;
                inputDmg = 0; // 攻撃失敗
                enemyHp -= totalLightningDmg;
                if (typeof showDamagePopup === 'function') showDamagePopup(totalLightningDmg);
            } else {
                lightningMsg = `<br><span style="color:#ff5252; font-weight:bold;">【ライトニングランス】コンボダメージ（${totalLightningDmg}）が攻撃ダメージ（${inputDmg}）を上回らなかったため、迎撃は失敗した。</span>`;
            }
        }

        // --- 闘禅一致などのアクションカード（セット）による反撃ダメージ計算 ---
        // モーダルで選択されたセットカードのみ反撃ダメージを計算
        const activatedSetCards = currentCombo.filter(c => c.isSetReaction && c._addedToReaction);
        const reactionDmg = calculateDamageFromCards(activatedSetCards, player);
        if (reactionDmg > 0) {
            let totalCounterDmg = reactionDmg;
            const hookContext = triggerHook('onAttack', {
                totalDmg: totalCounterDmg,
                logMsg,
                player,
                enemyOpen: els.chkEnemyOpen ? els.chkEnemyOpen.checked : false,
                currentCombo
            }, [...player.deck.passives, ...player.deck.summons]);
            
            totalCounterDmg = hookContext.totalDmg;
            enemyHp -= totalCounterDmg;
            
            const setCardNames = activatedSetCards.map(c => c.name).join('、');
            logMsg(`【闘禅一致】セットされた「${setCardNames || 'カード'}」のリアクション効果が発動！敵に <span class="damage">${totalCounterDmg}</span> のダメージを与えた！`, 'important');
            
            if (typeof showDamagePopup === 'function') showDamagePopup(totalCounterDmg);
            updateUI();
        }
        // ----------------------------------------------------
        
        let actualDmg = Math.max(0, inputDmg - defense);
        
        const cardLogs = currentCombo.map((c, idx) => {
            let detail = '';
            const match1 = c.effect.match(/(\d+)点軽減/) || c.effect.match(/ダメージを([0-9０-９]+)軽減/);
            const match2 = c.effect.match(/軽減[＋\+]?(\d+)/);
            if (match1) detail = `（軽減 ${match1[1].replace(/[０-９]/g, s => String.fromCharCode(s.charCodeAt(0) - 0xFEE0))}）`;
            else if (match2) detail = `（軽減 ${match2[1]}）`;

            if (c.name === 'パリィ') {
                const costSum = player.deck.passives.filter(p => !p.isDisabled && p.category.includes('肉体・パッシブ')).reduce((sum, p) => sum + (p.cost || 0), 0);
                detail = `（肉体・パッシブ合計コスト軽減 ${costSum}）`;
            } else if (c.name === 'イマジンアヴォイド') {
                const costSum = player.deck.passives.filter(p => !p.isDisabled && p.category.includes('知性・パッシブ')).reduce((sum, p) => sum + (p.cost || 0), 0);
                detail = `（知性・パッシブ合計コスト軽減 ${costSum}）`;
            } else if (c.name === '拒絶結界') {
                const costSum = player.deck.passives.filter(p => !p.isDisabled && p.category.includes('精神・パッシブ')).reduce((sum, p) => sum + (p.cost || 0), 0);
                detail = `（精神・パッシブ合計コスト軽減 ${costSum}）`;
            }
            
            if (c.name === 'ワイルドコール' && player.deck.summons.length > 0) {
                detail = `（召喚配置ボーナス軽減 2）`;
            }
            
            if (c.name === 'トラップコンボ') {
                let maxStr = 0;
                player.deck.summons.forEach(s => {
                    if (s.card.strength > maxStr) maxStr = s.card.strength;
                });
                detail = `（基本軽減2 ＋ 召喚強度ボーナス${maxStr}）`;
            }
            
            if (c.name === 'ドリフトヴェイド') {
                const def = c._driftDef || 3;
                detail = `（合計軽減 ${def}）`;
            }

            if (c.name === 'インターセプト') {
                const def = c._interceptDef || 0;
                detail = c._interceptBulletName
                    ? `（魔弾「${c._interceptBulletName}」消費・軽減 ${def}）`
                    : `（軽減 ${def}）`;
            }

            if (c.name === '『静かなる福音』') {
                const voidCount = player.deck.void.length;
                detail = `（廃棄札 ${voidCount}枚 × 2 ＝ 軽減 ${voidCount * 2}）`;
            }

            if (c.name === '『超強化』') {
                detail = `（軽減 10 / 捨札中ダメージ＆軽減＋5）`;
            }
            
            if (c.effect.includes('捨札と廃棄札の合計コストの半分ダメージを減少')) {
                const d = player.deck.discard.reduce((sum, c) => sum + c.cost, 0);
                const v = player.deck.void.reduce((sum, c) => sum + c.cost, 0);
                detail += `（割合軽減 ${Math.floor((d + v) / 2)}）`;
            }
            if (toVoid.has(idx)) detail += ` [廃棄へ]`;
            return `・「${c.name}」${detail}`;
        }).join('<br>');
        
        // 召喚の防御
        let summonDef = 0;
        let summonStanceDef = 0;
        let summonAuraDef = 0;
        const isMulti = els.chkMultiAttack && els.chkMultiAttack.checked;
        let summonLog = '';
        player.deck.summons.forEach(s => {
            if (s.stance === 'defend' || s.stance === 'both') {
                const match = s.card.effect.match(/攻(\d+)\s*[／/]\s*(?:防)?(\d+)/);
                if (match) {
                    let defVal = parseInt(match[2]);
                    
                    // Buffs
                    const honnouBuff = player.deck.discard.filter(c => c.name === '本能の覚醒').length * 2;
                    const jusoBuff = player.deck.passives.filter(c => c.name === '獣操棍' && !c.isDisabled).length * 1;
                    if (s.elementalerBuff) defVal += 2 * s.elementalerBuff;
                    defVal += honnouBuff + jusoBuff;
                    
                    if (s.card.name === 'スプリガン') {
                        const passiveStrSum = player.deck.passives.reduce((sum, p) => sum + (p.isDisabled ? 0 : (p.strength || 0)), 0);
                        defVal += passiveStrSum;
                    }
                    
                    if (s.card.name === '骸鎧の暴君') {
                        const isCost4Over = confirm("【骸鎧の暴君】の特殊効果について確認します。\n相手が使用したカードの中に「コスト4以上」のカードはありましたか？\n（※「キャンセル/いいえ」を押すと、防＋5が適用され合計8軽減になります）");
                        if (!isCost4Over) {
                            defVal += 5;
                            summonLog += `・召喚「${s.card.name}」の防御 (軽減 ${defVal}) <span style="color:#00ffff; font-size:0.8rem;">※特殊効果 ＋5適用</span><br>`;
                        } else {
                            summonLog += `・召喚「${s.card.name}」の防御 (軽減 ${defVal}) <span style="color:#ff5252; font-size:0.8rem;">※特殊効果は無効化された</span><br>`;
                        }
                        summonStanceDef += defVal; s._tempDefVal = defVal;
                    } else {
                        summonStanceDef += defVal; s._tempDefVal = defVal;
                        summonLog += `・召喚「${s.card.name}」の防御 (軽減 ${defVal})<br>`;
                    }
                }
            }
            
            if (s.card.name === 'ノーム') {
                summonAuraDef += 2;
                summonLog += `・【ノーム】常時効果 (軽減 2)<br>`;
            }
            
            if (s.card.name === 'アイアン・タイガー') {
                summonAuraDef += 2;
                summonLog += `・【アイアン・タイガー】常時効果 (軽減 2)<br>`;
            }
            
            if (s.card.name === '菌糸の獣骸') {
                summonAuraDef += 1;
                summonLog += `・【菌糸の獣骸】常時効果 (軽減 1)<br>`;
            }
            
            if (s.card.name === 'セントリードローン') {
                summonAuraDef += 1;
                summonLog += `・【セントリードローン】常時効果 (軽減 1)<br>`;
            }
        });
        
        let passiveDefLog = '';
        if (player && player.deck && player.deck.passives) {
            const hasSenshi = player.deck.passives.some(p => p.name === '戦士' && !p.isDisabled);
            if (hasSenshi) {
                passiveDefLog += `・【パッシブ】戦士の効果 (軽減 1)<br>`;
            }
            const suigetsuCards = player.deck.passives.filter(p => p.name === '水月の構え' && !p.isDisabled);
            if (suigetsuCards.length > 0) {
                let suigetsuTotalBonus = 0;
                for (const suigetsuCard of suigetsuCards) {
                    const otherBodyPassives = player.deck.passives.filter(p => p !== suigetsuCard && p.category.includes('肉体・パッシブ') && !p.isDisabled).length;
                    suigetsuTotalBonus += Math.floor(otherBodyPassives / 2);
                }
                if (suigetsuTotalBonus > 0) {
                    const countLabel = suigetsuCards.length > 1 ? ` ×${suigetsuCards.length}枚` : '';
                    passiveDefLog += `・【パッシブ】水月の構えの効果${countLabel} (軽減 ${suigetsuTotalBonus})<br>`;
                }
            }
        }
                if (player.deck.discard.some(c => c.name === 'ワイヤートラップ')) {
            summonLog += `<span style="color:#ffcc00; font-weight:bold;">・【ワイヤートラップ】捨札時効果 (攻撃してきた対象のイニシアチブ-2)</span><br>`;
        }
        if (isMulti) { summonDef = summonAuraDef; } else { summonDef = summonStanceDef + summonAuraDef; }
        summonLog += passiveDefLog;

        
        let totalDef = defense + summonDef;
        
        if (ignoreDef) {
            totalDef = 0;
        }
        
        actualDmg = Math.max(0, inputDmg - totalDef);
        
        if (nohmBlocked) {
            actualDmg = Math.max(0, actualDmg - 15);
        }
        

        
        // 予測防壁の効果：攻撃に使用されたカードが「公開状態」だった場合、ダメージを無効化
        let yosokuTriggered = false;
        if (els.chkAttackFromOpen && els.chkAttackFromOpen.checked) {
            if (currentCombo.some(c => c.name === '予測防壁')) {
                actualDmg = 0;
                yosokuTriggered = true;
            }
        }
        
        // マナカウンターの効果：ダメージを0にし、相手のコンボ枚数分の反射ダメージを与える
        let manaCounterTriggered = false;
        let counterDamage = 0;
        if (currentCombo.some(c => c.name === '『マナカウンター』')) {
            actualDmg = 0;
            manaCounterTriggered = true;
            const enemyComboCount = prompt("【『マナカウンター』効果】\n相手がこの攻撃で繋げた「コンボ枚数」を入力してください。\n（※その数値がそのまま相手への反射ダメージになります）", "0");
            if (enemyComboCount && !isNaN(enemyComboCount)) {
                counterDamage = parseInt(enemyComboCount);
            }
        }

        const cardStr = currentCombo.length > 0 ? `使用カード:<br>${cardLogs}<br>` : 'カード使用なし<br>';
        const yosokuMsg = yosokuTriggered ? `<br><span style="color:#00ffff; font-weight:bold;">【予測防壁】攻撃元が公開状態だったため、ダメージを完全に無効化！</span>` : '';
        const nohmMsg = nohmBlocked ? `<br><span style="color:#00ffff; font-weight:bold;">【ノーム】ユニットを廃棄し、ダメージを15点軽減した！</span>` : '';
        const manaCounterMsg = manaCounterTriggered ? `<br><span style="color:#ffcc00; font-weight:bold;">【『マナカウンター』】ダメージを完全に無効化（0にする）！<br>さらに、相手に「${counterDamage}点」のカウンターダメージを反射！</span>` : '';
        const additionalMsg = yosokuMsg + nohmMsg + manaCounterMsg + (typeof lightningMsg !== 'undefined' ? lightningMsg : '');
        
        if (ignoreDef) {
            logMsg(`${cardStr}${summonLog}敵からの攻撃（<span style="color:#cc44ff;">軽減無視！</span>）<br>元ダメージ: ${inputDmg}${additionalMsg}<br><span style="color:#ff5252;">最終ダメージ: ${actualDmg}</span>`, 'important');
        } else {
            logMsg(`${cardStr}${summonLog}敵からの攻撃！<br>元ダメージ: ${inputDmg}<br>カード軽減: ${totalDef}${additionalMsg}<br><span style="color:#ff5252;">最終ダメージ: ${actualDmg}</span>`, 'important');
        }
        
        if (actualDmg === 0) {
            // 流し斬りチェックはすべての軽減適用後に行うため、ここでは判定しない
        }
        
        if (manaCounterTriggered && counterDamage > 0) {
            enemyHp -= counterDamage;
        }
        
        currentCombo.forEach((card, idx) => {
            delete card.isSetReaction;
            delete card._addedToReaction;
            delete card._interceptDef;
            delete card._interceptBulletName;

            if (card._fromDiscard) {
                const discardIdx = player.deck.discard.lastIndexOf(card);
                if (discardIdx > -1) {
                    player.deck.discard.splice(discardIdx, 1);
                    player.deck.void.push(card);
                    logMsg(`「${card.name}」は捨札から使用されたため廃棄札に移動した。`);
                }
                delete card._fromDiscard;
                return;
            }

            // 使用後廃棄のテキストを持つカード
            if (/このカードは.*?廃棄札.*?移動する/.test(card.effect)) {
                const discardIdx = player.deck.discard.lastIndexOf(card);
                if (discardIdx > -1) {
                    player.deck.discard.splice(discardIdx, 1);
                    player.deck.void.push(card);
                    logMsg(`「${card.name}」は効果により廃棄札に移動した。`);
                }
                return;
            }

            if (card.category.includes('召喚') || card.effect.includes('召喚・攻') || card.effect.includes('召喚　攻') || card.effect.includes('召喚 攻') || card.effect.includes('召喚　攻') || card.effect.includes('召喚 攻')) {
                const discardIdx = player.deck.discard.lastIndexOf(card);
                if (discardIdx > -1) {
                    player.deck.discard.splice(discardIdx, 1);
                    const initStance = (card.effect.includes('攻撃行動を行わない') || card.name === 'セントリードローン') ? 'defend' : ((card.effect.includes('このユニットは1ターンの間に攻撃と防御を1回ずつ行うことができる') || card.effect.includes('このユニットは攻撃と防御を1回ずつ行うことができる')) ? 'both' : 'defend');
                    player.deck.summons.push({ card: card, stance: initStance });
                    if (card.name === 'ウィスプ') {
                        const drawn = player.deck.draw(1);
                        if (drawn > 0) logMsg(`【ウィスプ】召喚時効果：山札からカードを1枚引いた！`, 'important');
                    }
                    if (card.name === 'ケットシー') {
                        const drawn = player.deck.draw(2);
                        if (drawn > 0) logMsg(`【ケットシー】召喚時効果：山札からカードを${drawn}枚引いた！`, 'important');
                    }
                }
            } else if (toVoid.has(idx)) {
                const discardIdx = player.deck.discard.lastIndexOf(card);
                if (discardIdx > -1) {
                    player.deck.discard.splice(discardIdx, 1);
                    player.deck.void.push(card);
                }
            }
        });
        
        // 流し斬りの判定用にカウンターフラグを保持（comboクリア前に判定）
        const hasNagashigiri = currentCombo.some(c => c.name === '流し斬り' || c.effect.includes('この効果でダメージを防ぎ切った場合、対象にダメージ＋5を与える'));
        const hasGenwaku = currentCombo.some(c => c.name === '幻惑のコーラス');
        
        // 超速判断の処理
        const hasChosoku = currentCombo.some(c => c.name === '超速判断' || c.effect.includes('捨札からコスト3以下のカードを1枚引く'));
        if (hasChosoku) {
            window.dispatchEvent(new CustomEvent('requestRecoverCard', {
                detail: {
                    filterFunc: c => c.cost <= 3 && !currentCombo.includes(c),
                    title: "超速判断の効果",
                    desc: "捨札からコスト3以下のカードを1枚引きます。",
                    onSelect: (card) => {
                        player.deck.hand.push(card);
                        logMsg(`【超速判断】捨札から「${card.name}」を手札に加えました。`);
                    },
                    playerObj: player
                }
            }));
        }
        
        // 大地の息吹の処理
        const hasDaichi = currentCombo.some(c => c.name === '大地の息吹');
        const daichiTargetCards2 = [...player.deck.void, ...player.deck.discard];
        if (hasDaichi && daichiTargetCards2.some(c => c.category.includes('召喚') || c.effect.includes('召喚・攻') || c.effect.includes('召喚　攻') || c.effect.includes('召喚 攻'))) {
            window.dispatchEvent(new CustomEvent('requestRecoverCard', {
                detail: {
                    filterFunc: c => c.category.includes('召喚') || c.effect.includes('召喚・攻') || c.effect.includes('召喚　攻') || c.effect.includes('召喚 攻'),
                    title: "大地の息吹の効果",
                    desc: "捨札または廃棄札から「召喚」カードを1枚選んで手札に加えます。",
                    source: 'void_or_discard',
                    onSelect: (card) => {
                        player.deck.hand.push(card);
                        logMsg(`【大地の息吹】「${card.name}」を手札に加えました。`);
                    },
                    playerObj: player
                }
            }));
        }
        
        // ウンディーネ召喚時効果
        const hasUndine = currentCombo.some(c => c.name === 'ウンディーネ');
        if (hasUndine && player.deck.void.some(c => c.cost <= 2)) {
            window.dispatchEvent(new CustomEvent('requestRecoverCard', {
                detail: {
                    filterFunc: c => c.cost <= 2,
                    title: "ウンディーネ：召喚時効果",
                    desc: "山札に戻すコスト2以下の廃棄札を選んでください。",
                    source: 'void',
                    onSelect: (card) => {
                        player.deck.mountain.push(card);
                        logMsg(`【ウンディーネ】対象の廃棄札「${card.name}」を山札に戻した！`);
                    },
                    playerObj: player
                }
            }));
        }
        
        // ジャミングプロトコルの処理
        const hasJamming = currentCombo.some(c => c.name === 'ジャミングプロトコル');
        if (hasJamming) {
            logMsg(`【ジャミングプロトコル】通信を傍受・妨害！<br><span style="color:#ffcc00; font-weight:bold;">※攻撃を行ってきた敵の任意の手札1枚を表向き（公開状態）にさせてください！</span><br>（公開状態にした場合は、画面下部の「敵手札オープン中」にチェックを入れてください）`, 'important');
        }
        
        currentCombo = [];
        els.incomingDmg.value = '';
        els.chkIgnoreDef.checked = false; // チェックをリセット
        els.chkAttackFromOpen.checked = false;
        
        // --- フックシステムの呼び出し（ダメージ計算後、適用前） ---
        const activeCards = [...player.deck.passives, ...player.deck.summons];
        const hookContext = triggerHook('onBeforeDamageTaken', { 
            pendingDamage: actualDmg, 
            player: player,
            logMsg: logMsg 
        }, activeCards);
        
        if (!ignoreDef) {
            actualDmg = hookContext.pendingDamage;
        }
        // ----------------------------------------------------
        
        // --- 流し斬りカウンター判定（すべての軽減適用後） ---
        if (actualDmg <= 0 && hasNagashigiri) {
            let counterDmg = 5;
            const counterHook = triggerHook('onAttack', {
                totalDmg: counterDmg,
                logMsg,
                player,
                enemyOpen: els.chkEnemyOpen ? els.chkEnemyOpen.checked : false,
                currentCombo: []
            }, player.deck.passives);
            
            counterDmg = counterHook.totalDmg;
            enemyHp -= counterDmg;
            logMsg(`【流し斬り】の効果発動！すべての軽減でダメージを防ぎ切り、カウンターで敵に ${counterDmg} ダメージを与えた！`, 'important');
            if (typeof showDamagePopup === 'function') showDamagePopup(counterDmg);
        }
        
        // --- 幻惑のコーラス判定 ---
        if (actualDmg <= 0 && hasGenwaku) {
            logMsg(`【幻惑のコーラス】ダメージを完全に防ぎ切った！<br><span style="color:#ffcc00; font-weight:bold;">※この攻撃を受けた対象者は、山札からカードを1枚引いてください。</span>`, 'important');
        }
        
        // --- トラップコンボカウンター判定 ---
        const hasTrapCombo = currentCombo.some(c => c.name === 'トラップコンボ');
        if (hasTrapCombo && player.deck.summons.length > 0) {
            const overlay = document.createElement('div');
            overlay.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.8); z-index:9999; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:20px;';
            
            const title = document.createElement('h3');
            title.innerText = 'トラップコンボ：カウンターを行うユニットを選択';
            title.style.color = '#fff';
            title.style.marginBottom = '20px';
            title.style.textAlign = 'center';
            overlay.appendChild(title);
            
            const honnouBuff = player.deck.discard.filter(c => c.name === '本能の覚醒').length * 2;
            const jusoBuff = player.deck.passives.filter(c => c.name === '獣操棍' && !c.isDisabled).length * 1;
            
            player.deck.summons.forEach(s => {
                const btn = document.createElement('button');
                btn.className = 'btn btn-primary';
                btn.style.cssText = 'margin:10px; width:80%; max-width:300px; padding:10px; font-size:1.1rem; text-align:center;';
                btn.innerText = s.card.name;
                btn.addEventListener('click', () => {
                    document.body.removeChild(overlay);
                    
                    let trapCounterDmg = 0;
                    const match = s.card.effect.match(/攻(\d+)\s*[／/]\s*(?:防)?(\d+)/);
                    if (match) {
                        let atk = parseInt(match[1]);
                        if (s.elementalerBuff) atk += 2 * s.elementalerBuff;
                        atk += honnouBuff + jusoBuff;
                        trapCounterDmg += atk;
                    }
                    
                    if (trapCounterDmg > 0) {
                        const counterHook = triggerHook('onAttack', {
                            totalDmg: trapCounterDmg,
                            logMsg,
                            player,
                            enemyOpen: els.chkEnemyOpen ? els.chkEnemyOpen.checked : false,
                            currentCombo: []
                        }, player.deck.passives);
                        trapCounterDmg = counterHook.totalDmg;
                        enemyHp -= trapCounterDmg;
                        logMsg(`【トラップコンボ】の効果発動！召喚「${s.card.name}」によるカウンター攻撃で敵に ${trapCounterDmg} ダメージを与えた！`, 'important');
                        if (typeof showDamagePopup === 'function') showDamagePopup(trapCounterDmg);
                        updateUI();
                    }
                });
                overlay.appendChild(btn);
            });
            document.body.appendChild(overlay);
        }
        
        if (els.chkMultiAttack && els.chkMultiAttack.checked) {
            let baseDmgForSummons = inputDmg;
            if (yosokuTriggered || manaCounterTriggered) {
                baseDmgForSummons = 0;
            }
            if (nohmBlocked) {
                baseDmgForSummons = Math.max(0, baseDmgForSummons - 15);
            }
            if (baseDmgForSummons > 0 && player.deck.summons.length > 0) {
                logMsg(`<span style="color:#ffcc00; font-weight:bold;">【複数攻撃】すべての召喚ユニットへの個別ダメージ判定（基本 ${baseDmgForSummons} 点）</span>`, 'important');
                const summonsToDestroy = [];
                player.deck.summons.forEach((s) => {
                    let myDef = (s._tempDefVal || 0) + summonAuraDef;
                    if (ignoreDef) myDef = 0;
                    let dmgToTake = Math.max(0, baseDmgForSummons - myDef);
                    let endurance = s.card.cost;
                    
                    if (s.card.name === '古の屍竜') {
                        logMsg(`【古の屍竜】※肉体カテゴリーの攻撃ならダメージ3点軽減ですが、自動処理ではそのままダメージ計算されます。`, 'important');
                    }
                    if (s.card.name === '彷徨う砂塵霊') {
                        summonsToDestroy.push(s);
                        logMsg(`「${s.card.name}」はダメージを0にして廃棄札へ移動した！`, 'important');
                        return;
                    }
                    
                    if (dmgToTake >= endurance) {
                        summonsToDestroy.push(s);
                        logMsg(`「${s.card.name}」はダメージ（${dmgToTake}）に耐えきれず破壊された！`, 'damage');
                    } else {
                        logMsg(`「${s.card.name}」はダメージ（${dmgToTake}）に耐えた！(場に残る)`, 'important');
                    }
                });
                
                summonsToDestroy.forEach(s => {
                    const idx = player.deck.summons.indexOf(s);
                    if (idx > -1) {
                        player.deck.summons.splice(idx, 1);
                        if (s.card.isChimera && s.card.originalCards) {
                            s.card.originalCards.forEach(c => player.deck.void.push(c));
                        } else if (s.card.name === 'シルフ') {
                            player.deck.hand.push(s.card);
                        } else {
                            player.deck.void.push(s.card);
                        }
                        handleSummonVoided(player, s.card);
                    }
                });
            }
            els.chkMultiAttack.checked = false;
        }

        if (actualDmg > 0) {

            pendingDamage = actualDmg;
            updateDamageModalUI();
            els.damageModal.classList.remove('hidden');
        } else if (hookContext.pendingDamage <= 0 && actualDmg <= 0) {

            logMsg('ダメージ処理が完了しました（最終ダメージ0）。');
            isGuardStanceActive = false;
        }
        if (els.chkMultiAttack) els.chkMultiAttack.checked = false;
        updateUI();
    }

    els.btnReact.addEventListener('click', () => {
        let inputDmg = parseInt(els.incomingDmg.value);
        if (isNaN(inputDmg) || inputDmg <= 0) {
            alert('敵のダメージを入力してください。');
            return;
        }
        
        const ignoreDef = els.chkIgnoreDef.checked;
        
        const hasReaction = player.deck.hand.some(c => c.category.includes('リアクション'));
        const hasSetCard = currentCombo.some(c => c.isSetReaction);
        if (hasReaction || hasSetCard) {
            openReactionModal(inputDmg, ignoreDef);
        } else {
            processReaction(inputDmg, ignoreDef);
        }
    });

    document.querySelectorAll('.stat-dmg-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const statKey = btn.dataset.stat;
            const stat = player.stats[statKey];
            
            if (stat.currentVal <= 0) {
                alert(`すでに${stat.name}の現在値は0です！別の能力値を選んでください。`);
                return;
            }
            
            let mitigation = stat.takeDamage();
            const hasAnimaOverload = player.deck.passives.some(p => p.name === 'アニマオーバーロード' && !p.isDisabled);
            if (hasAnimaOverload) {
                mitigation += 2;
                logMsg(`【アニマオーバーロード】効果発動！能力値による軽減量が ＋2 された！（計 ${mitigation} 点軽減）`, 'important');
            }
            pendingDamage -= mitigation;
            logMsg(`${stat.name}で受けた！(現在値-1) ダメージを ${mitigation} 点軽減！`);
            
            const hasBoar = player.deck.summons.some(s => s.card.name === 'ライトニングボア');
            if (hasBoar) {
                logMsg('【ライトニングボアの効果】ダメージを受けたため、対象へ「1点」のダメージを返す！', 'important');
                if (typeof enemyHp !== 'undefined') {
                    enemyHp -= 1;
                }
                if (typeof showDamagePopup === 'function') {
                    showDamagePopup(1);
                }
            }
            
            if (pendingDamage <= 0) {
                pendingDamage = 0;
                logMsg('ダメージ処理が完了しました。');
                els.damageModal.classList.add('hidden'); isGuardStanceActive = false;
            } else {
                updateDamageModalUI();
            }
            updateUI();
            
            if (stat.currentVal === 0) {
                logMsg(`【能力値ブレイク】${stat.name}の現在値が0になりました！`, 'important');
                openZeroStatRecoveryModal();
            }
        });
    });
    
    const btnAllOut = document.getElementById('btn-all-out');
    if (btnAllOut) {
        btnAllOut.addEventListener('click', () => {
            if (confirm('本当に「オールアウト」を実行しますか？\n手札と捨札がすべて廃棄札に送られ、ダメージを0にします。')) {
                const handCount = player.deck.hand.length;
                const discardCount = player.deck.discard.length;
                
                player.deck.void.push(...player.deck.hand);
                player.deck.hand = [];
                
                player.deck.void.push(...player.deck.discard);
                player.deck.discard = [];
                
                pendingDamage = 0;
                logMsg(`【オールアウト発動】手札${handCount}枚・捨札${discardCount}枚をすべて廃棄し、ダメージを0にした！`, 'important');
                
                els.damageModal.classList.add('hidden');
                isGuardStanceActive = false;
                updateUI();
            }
        });
    }
    
    function openZeroStatRecoveryModal() {
        const renderList = (container, cardArray, sourceName) => {
            container.innerHTML = '';
            if (cardArray.length === 0) {
                container.innerHTML = '<span style="color:#555; font-size:0.75rem;">カードがありません</span>';
                return;
            }
            cardArray.forEach((card, idx) => {
                const cDiv = document.createElement('div');
                cDiv.className = 'discard-item';
                cDiv.style.cssText = 'display:flex; justify-content:space-between; align-items:center; background:#111; padding:8px; border-radius:5px; margin-bottom:5px; cursor:pointer;';
                cDiv.innerHTML = `
                    <div><strong>${card.name}</strong><br><small style="color:#aaa;">コスト${card.cost} / ${card.category}</small></div>
                    <div style="color:#4caf50;">回収</div>
                `;
                cDiv.addEventListener('click', () => {
                    const limit = player.maxHandSize;
                    const newCount = player.deck.hand.length + 1;
                    if (newCount > limit) {
                        if (!confirm(`【警告】手札の上限（${limit}枚）を超えます（回収後: ${newCount}枚）。それでも回収しますか？`)) {
                            return;
                        }
                    }
                    cardArray.splice(idx, 1);
                    player.deck.hand.push(card);
                    logMsg(`ブレイク効果で${sourceName}から「${card.name}」を手札に戻した！`, 'important');
                    els.zeroStatModal.classList.add('hidden');
                    updateUI();
                });
                container.appendChild(cDiv);
            });
        };
        
        renderList(els.zeroDiscardList, player.deck.discard, '捨札');
        renderList(els.zeroVoidList, player.deck.void, '廃棄札');
        
        els.btnSkipZeroRecovery.onclick = () => {
            els.zeroStatModal.classList.add('hidden');
        };
        
        els.zeroStatModal.classList.remove('hidden');
    }
    
    function updateDamageModalUI() {
        els.remainingDmgDisplay.innerText = pendingDamage;
        
        // 廃棄用リストの描画
        const renderList = (container, cardArray, sourceName) => {
            container.innerHTML = '';
            if (cardArray.length === 0) {
                container.innerHTML = '<span style="color:#555; font-size:0.75rem;">カードがありません</span>';
                return;
            }
            cardArray.forEach((card, idx) => {
                const cDiv = document.createElement('div');
                cDiv.style.cssText = 'display:flex; justify-content:space-between; align-items:center; background:#111; padding:5px; border-radius:3px; font-size:0.8rem;';
                
                const btnLabel = isGuardStanceActive ? 'ダメージを受ける' : '廃棄';
                cDiv.innerHTML = `<span>${card.name} (コスト${card.cost})</span> <button class="btn btn-primary" style="padding:2px 6px; font-size:0.7rem;">${btnLabel}</button>`;
                
                cDiv.querySelector('button').addEventListener('click', () => {
                    const dmgToTake = pendingDamage;
                    
                    if (isGuardStanceActive) {
                        // ガードスタンス発動中：召喚ユニットと同じ処理
                        if (dmgToTake > card.cost) {
                            cardArray.splice(idx, 1);
                            player.deck.void.push(card);
                            pendingDamage -= card.cost;
                            logMsg(`「${card.name}」で受けたが、ダメージに耐えきれず破壊され、廃棄札に移動した！（残り: ${pendingDamage}）`, 'damage');
                        } else {
                            pendingDamage = 0;
                            logMsg(`「${card.name}」でダメージを受け止めた！(${sourceName}に残ります)`, 'important');
                        }
                    } else {
                        // 通常：アクションカードを廃棄してコスト分軽減
                        const mitigation = card.cost;
                        cardArray.splice(idx, 1);
                        player.deck.void.push(card);
                        
                        pendingDamage -= mitigation;
                        if (pendingDamage <= 0) {
                            pendingDamage = 0;
                            logMsg(`${sourceName}の「${card.name}」を廃棄してダメージを防ぎ切った！`, 'important');
                        } else {
                            logMsg(`${sourceName}の「${card.name}」を廃棄して ${mitigation} 点軽減！（残り: ${pendingDamage}）`);
                        }
                    }
                    
                    if (pendingDamage <= 0) {
                        pendingDamage = 0;
                        els.damageModal.classList.add('hidden'); isGuardStanceActive = false;
                        updateUI();
                    } else {
                        updateDamageModalUI(); // 再描画
                    }
                });
                container.appendChild(cDiv);
            });
        };
        
        renderList(els.dmgHandList, player.deck.hand, '手札');
        renderList(els.dmgDiscardList, player.deck.discard, '捨札');
        
        // 召喚ユニット用のリスト（コスト分軽減ではなく、ダメージを受ける）
        els.dmgSummonList.innerHTML = '';
        if (player.deck.summons.length === 0) {
            els.dmgSummonList.innerHTML = '<span style="color:#555; font-size:0.75rem;">召喚ユニットがいません</span>';
        } else {
            player.deck.summons.forEach((s, idx) => {
                let currentEndurance = s.card.cost;
                const hasBeastTamer = player.deck.passives.some(p => p.name === '魔獣使い' && !p.isDisabled);
                if (hasBeastTamer) {
                    currentEndurance += 2;
                }

                const cDiv = document.createElement('div');
                cDiv.style.cssText = 'display:flex; justify-content:space-between; align-items:center; background:#111; padding:5px; border-radius:3px; font-size:0.8rem;';
                cDiv.innerHTML = `<span>${s.card.name} (耐久${currentEndurance})</span> <button class="btn btn-primary" style="padding:2px 6px; font-size:0.7rem;">ダメージを受ける</button>`;
                cDiv.querySelector('button').addEventListener('click', () => {
                    let dmgToTake = pendingDamage;
                    let endurance = currentEndurance;
                    
                    if (s.card.name === '古の屍竜') {
                        const isFlesh = confirm("【古の屍竜】の特殊効果について確認します。\nこの攻撃によるダメージは「肉体カテゴリー」によるものですか？\n（※「OK」を押すと、自身に対するダメージを3点軽減して判定します）");
                        if (isFlesh) {
                            dmgToTake = Math.max(0, dmgToTake - 3);
                            logMsg(`【古の屍竜の効果】「肉体カテゴリー」のダメージを3点軽減！（${pendingDamage} → ${dmgToTake}）`, 'important');
                        }
                    }
                    
                    if (s.card.name === '彷徨う砂塵霊') {
                        // ダメージを全て無効化し、廃棄札へ移動する
                        player.deck.summons.splice(idx, 1);
                        player.deck.void.push(s.card); handleSummonVoided(player, s.card);
                        pendingDamage = 0;
                        logMsg(`「${s.card.name}」がダメージを身代わりにした！<br><span style="color:#00ffff; font-weight:bold;">【特殊効果】ダメージを0にし、廃棄札へ移動した！</span>`, 'important');
                    } else if (dmgToTake >= endurance) {
                        // 破壊される
                        player.deck.summons.splice(idx, 1);
                        pendingDamage -= endurance;
                        
                        if (s.card.isChimera && s.card.originalCards) {
                            // 合成獣が破壊された場合、素材カードを全て廃棄札へ
                            s.card.originalCards.forEach(c => player.deck.void.push(c)); handleSummonVoided(player, s.card);
                            logMsg(`「${s.card.name}」で受けたが、ダメージに耐えきれず破壊された！<br><span style="color:#00ffff; font-weight:bold;">合成素材となっていた全てのカードが廃棄札に移動した！</span>（残り: ${pendingDamage}）`, 'damage');
                        } else if (s.card.name === 'シルフ') {
                            player.deck.hand.push(s.card);
                            logMsg(`「${s.card.name}」で受けたが、ダメージに耐えきれず破壊され、<span style="color:#00ffff; font-weight:bold;">手札に戻った！</span>（残り: ${pendingDamage}）`, 'damage');
                        } else if (s.card.name === 'フリップサイド・ヒュドラ') {
                            const doRegen = confirm(`【フリップサイド・ヒュドラ】が破壊されました。\n②『超再生』を発動しますか？\n（※OKを押すと、ヒュドラは廃棄札ではなく山札の一番上に戻ります。捨札からコスト合計8になるよう手動でカードを廃棄してください）`);
                            if (doRegen) {
                                player.deck.deck.unshift(s.card);
                                logMsg(`「${s.card.name}」が破壊されたが、<span style="color:#00ffff; font-weight:bold;">『超再生』により山札の一番上に戻った！</span><br>（※捨札からコスト8分を手動で廃棄してください）`, 'important');
                            } else {
                                player.deck.void.push(s.card); handleSummonVoided(player, s.card);
                                logMsg(`「${s.card.name}」で受けたが、ダメージに耐えきれず破壊され、廃棄札に移動した！（残り: ${pendingDamage}）`, 'damage');
                            }
                        } else {
                            player.deck.void.push(s.card); handleSummonVoided(player, s.card);
                            logMsg(`「${s.card.name}」で受けたが、ダメージに耐えきれず破壊され、廃棄札に移動した！（残り: ${pendingDamage}）`, 'damage');
                        }
                        
                        if (s.card.name === '怨樹の角魔') {
                            logMsg('【怨樹の角魔の効果】廃棄札に移動したため、攻撃者はコスト4以下のカード1枚を廃棄札に移動する！', 'damage');
                        }
                        
                        if (s.card.name === '赫怒の熔魔') {
                            logMsg('【赫怒の熔魔の効果】廃棄札に移動したため、任意の対象全てに3点のダメージを与える！', 'damage');
                        }
                        
                        if (s.card.name === '呪響骸鳥') {
                            logMsg('【呪響骸鳥の効果】自身が廃棄札に移動したため、対象のコスト3以下の捨札1枚を強制的に廃棄札へと移動させる！', 'damage');
                        }
                        
                        if (s.card.name === 'ライトニングボア') {
                            logMsg('【ライトニングボアの効果】自身がダメージを受けたため、対象へ「1点」のダメージを返す！', 'important');
                            if (typeof enemyHp !== 'undefined') enemyHp -= 1;
                            if (typeof showDamagePopup === 'function') showDamagePopup(1);
                        }
                    } else {
                        // 耐え切る
                        pendingDamage = 0;
                        logMsg(`「${s.card.name}」でダメージを受け止めた！`, 'important');
                        
                        if (s.card.name === 'ライトニングボア') {
                            logMsg('【ライトニングボアの効果】自身がダメージを受けたため、対象へ「1点」のダメージを返す！', 'important');
                            if (typeof enemyHp !== 'undefined') enemyHp -= 1;
                            if (typeof showDamagePopup === 'function') showDamagePopup(1);
                        }
                    }
                    
                    if (pendingDamage <= 0) {
                        pendingDamage = 0;
                        els.damageModal.classList.add('hidden'); isGuardStanceActive = false;
                        updateUI();
                    } else {
                        updateDamageModalUI(); // 再描画
                    }
                });
                els.dmgSummonList.appendChild(cDiv);
            });
        }
        
        // パッシブ装備用のリスト（すべて表示し、効果によって処理を変える）
        els.dmgPassiveList.innerHTML = '';
        if (player.deck.passives.length === 0) {
            els.dmgPassiveList.innerHTML = '<span style="color:#555; font-size:0.75rem;">身代わりにできるパッシブ装備がありません</span>';
        } else {
            player.deck.passives.forEach((pCard) => {
                const idx = player.deck.passives.indexOf(pCard);
                const cDiv = document.createElement('div');
                cDiv.style.cssText = 'display:flex; justify-content:space-between; align-items:center; background:#111; padding:5px; border-radius:3px; font-size:0.8rem;';
                
                const isBulwark = pCard.effect.includes('このカードでダメージを受けた場合');
                const btnLabel = (isBulwark || isGuardStanceActive) ? 'ダメージを受ける' : '廃棄';
                
                cDiv.innerHTML = `<span>${pCard.name} (コスト${pCard.cost})</span> <button class="btn btn-primary" style="padding:2px 6px; font-size:0.7rem;">${btnLabel}</button>`;
                cDiv.querySelector('button').addEventListener('click', () => {
                    const dmgToTake = pendingDamage;
                    
                    if (isBulwark || isGuardStanceActive) {
                        // 召喚ユニットやガードスタンスと同じ処理（コスト以下なら耐える）
                        if (dmgToTake > pCard.cost) {
                            player.deck.passives.splice(idx, 1);
                            player.deck.void.push(pCard);
                            pendingDamage -= pCard.cost;
                            logMsg(`「${pCard.name}」で受けたが、ダメージに耐えきれず破壊され、廃棄札に移動した！（残り: ${pendingDamage}）`, 'damage');
                        } else {
                            pendingDamage = 0;
                            logMsg(`「${pCard.name}」でダメージを受け止めた！(パッシブとして場に残ります)`, 'important');
                        }
                    } else {
                        // アクションカードと同じ処理（強制的に廃棄してコスト分軽減）
                        player.deck.passives.splice(idx, 1);
                        player.deck.void.push(pCard);
                        pendingDamage -= pCard.cost;
                        
                        if (pendingDamage <= 0) {
                            pendingDamage = 0;
                            logMsg(`パッシブ装備「${pCard.name}」を廃棄してダメージを防ぎ切った！`, 'important');
                        } else {
                            logMsg(`パッシブ装備「${pCard.name}」を廃棄して ${pCard.cost} 点軽減！（残り: ${pendingDamage}）`);
                        }
                    }
                    
                    if (pendingDamage <= 0) {
                        pendingDamage = 0;
                        els.damageModal.classList.add('hidden'); isGuardStanceActive = false;
                        updateUI();
                    } else {
                        updateDamageModalUI(); // 再描画
                    }
                });
                els.dmgPassiveList.appendChild(cDiv);
            });
        }
    }
    
    // ナビゲーション
    els.btnDeckToChara.addEventListener('click', () => {
        els.deckBuilderScreen.classList.add('hidden');
        showCharaScreen();
    });

    els.btnPrintDeck.addEventListener('click', () => {
        const cardsToPrint = selectedCardsForDeck.length > 0 ? selectedCardsForDeck : player.deck.mountain;
        if (cardsToPrint.length === 0) {
            alert('印刷するカードがありません。デッキにカードを追加してください。');
            return;
        }
        
        // 印刷用HTMLを構築（9枚ずつページ区切り）
        let printHTML = '';
        const cards = cardsToPrint;
        
        for (let i = 0; i < cards.length; i += 9) {
            printHTML += '<div class="print-page">';
            const pageCards = cards.slice(i, i + 9);
            
            for (let r = 0; r < 3; r++) {
                const rowCards = pageCards.slice(r * 3, r * 3 + 3);
                if (rowCards.length === 0) break;
                
                printHTML += '<div class="print-row">';
                rowCards.forEach(card => {
                    printHTML += `
                        <div class="print-card">
                            <div class="print-card-title">${card.name}</div>
                            <div class="print-card-cat">${card.category}</div>
                            <div class="print-card-stats">
                                <span>ｺｽﾄ:${card.cost}</span>
                                <span>強度:${card.strength}</span>
                            </div>
                            <div class="print-card-effect">${card.effect}</div>
                        </div>
                    `;
                });
                printHTML += '<div style="clear:both;"></div></div>';
            }
            printHTML += '</div>';
        }
        
        els.printArea.innerHTML = printHTML;
        
        // 印刷ダイアログを呼び出す
        setTimeout(() => {
            window.print();
        }, 100);
    });

    els.btnBattleToChara.addEventListener('click', () => {
        if (!confirm('バトルを中断してデッキ構築に戻りますか？\n（※バトル中の手札や盤面はリセットされます）')) return;
        els.battleScreen.classList.add('hidden');
        showDeckBuilder();
    });

    // 現在の手札のカード名をクリップボードにコピー
    if (els.btnCopyHand) {
        els.btnCopyHand.addEventListener('click', () => {
            if (!player || !player.deck || player.deck.hand.length === 0) {
                alert('現在、手札にカードがありません。');
                return;
            }
            const handNamesText = player.deck.hand.map(c => c.name).join('\n');

            const copyFallback = () => {
                let copied = false;
                try {
                    const ta = document.createElement('textarea');
                    ta.value = handNamesText;
                    ta.style.cssText = 'position:fixed; left:-9999px; top:-9999px;';
                    document.body.appendChild(ta);
                    ta.select();
                    ta.setSelectionRange(0, ta.value.length);
                    copied = document.execCommand('copy');
                    document.body.removeChild(ta);
                } catch (e) {
                    copied = false;
                }
                if (copied) {
                    alert('現在の手札をクリップボードにコピーしました！\n\n' + handNamesText);
                } else {
                    alert('クリップボードへのコピーに失敗しました。以下の手札を手動でコピーしてください：\n\n' + handNamesText);
                }
            };

            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(handNamesText).then(() => {
                    alert('現在の手札をクリップボードにコピーしました！\n\n' + handNamesText);
                }).catch(() => {
                    copyFallback();
                });
            } else {
                copyFallback();
            }
        });
    }

    if (els.btnShareStatus) {
        els.btnShareStatus.addEventListener('click', () => {
            let msg = '';
            if (isGeneralMode) {
                const getPassiveBonus = (categoryFilter) => {
                    return player.deck.passives.reduce((sum, p) => {
                        if (p.isDisabled) return sum; // 無効化されている場合は加算しない
                        if (p.category.includes(categoryFilter) || p.category.includes('全て')) {
                            return sum + (p.strength || 0);
                        }
                        return sum;
                    }, 0);
                };
                const bodyBonus = getPassiveBonus('肉体');
                const intBonus = getPassiveBonus('知性');
                const menBonus = getPassiveBonus('精神');
                
                const bodyTotal = player.stats.body.maxVal + bodyBonus;
                const intTotal = player.stats.int.maxVal + intBonus;
                const menTotal = player.stats.men.maxVal + menBonus;
                
                msg = `【一般判定ステータス（最大値＋パッシブ補正）】<br>` +
                      `肉体: ${bodyTotal} (基本${player.stats.body.maxVal}+補正${bodyBonus}) | ` +
                      `知性: ${intTotal} (基本${player.stats.int.maxVal}+補正${intBonus}) | ` +
                      `精神: ${menTotal} (基本${player.stats.men.maxVal}+補正${menBonus})<br>`;
            } else {
                msg = `【現在のステータス】<br>` +
                      `肉体: ${player.stats.body.currentVal}/${player.stats.body.maxVal} | ` +
                      `知性: ${player.stats.int.currentVal}/${player.stats.int.maxVal} | ` +
                      `精神: ${player.stats.men.currentVal}/${player.stats.men.maxVal}<br>`;
            }
            
            msg += `手札: ${player.deck.hand.length}枚 | ` +
                   `山札: ${player.deck.mountain.length}枚 | ` +
                   `捨札: ${player.deck.discard.length}枚 | ` +
                   `廃棄: ${player.deck.void.length}枚`;
                   
            logMsg(msg, 'important');

            // ココフォリア用コマデータ（Clipboard API形式）を生成してクリップボードにコピー
            const passiveNames = player.deck.passives.map(p => p.isDisabled ? `${p.name}(裏)` : p.name);
            const summonNames = player.deck.summons.map(s => s.card.name);
            const memoLines = [];
            if (passiveNames.length > 0) memoLines.push(`【パッシブ】${passiveNames.join(' / ')}`);
            if (summonNames.length > 0) memoLines.push(`【召喚】${summonNames.join(' / ')}`);

            const ccfoliaData = {
                kind: 'character',
                data: {
                    name: player.name || 'プレイヤー',
                    initiative: Number(player.initiative) || 0,
                    memo: memoLines.join('\n'),
                    status: [
                        { label: '肉体', value: player.stats.body.currentVal, max: player.stats.body.maxVal },
                        { label: '知性', value: player.stats.int.currentVal, max: player.stats.int.maxVal },
                        { label: '精神', value: player.stats.men.currentVal, max: player.stats.men.maxVal },
                        { label: '山札', value: player.deck.mountain.length, max: 0 },
                        { label: '手札', value: player.deck.hand.length, max: player.maxHandSize },
                        { label: '捨札', value: player.deck.discard.length, max: 0 },
                        { label: '廃棄札', value: player.deck.void.length, max: 0 }
                    ]
                }
            };
            const ccfoliaJson = JSON.stringify(ccfoliaData);

            const copyFallback = () => {
                let copied = false;
                try {
                    const ta = document.createElement('textarea');
                    ta.value = ccfoliaJson;
                    ta.style.cssText = 'position:fixed; left:-9999px; top:-9999px;';
                    document.body.appendChild(ta);
                    ta.select();
                    ta.setSelectionRange(0, ta.value.length);
                    copied = document.execCommand('copy');
                    document.body.removeChild(ta);
                } catch (e) {
                    copied = false;
                }
                if (copied) {
                    alert(`ココフォリア用のコマデータをクリップボードにコピーしました！\nココフォリアの盤面で貼り付け（Ctrl+V / Cmd+V）してください。\n\n山札:${player.deck.mountain.length} / 手札:${player.deck.hand.length} / 捨札:${player.deck.discard.length} / 廃棄札:${player.deck.void.length}`);
                } else {
                    alert('クリップボードへのコピーに失敗しました。以下のテキストを手動でコピーしてください：\n\n' + ccfoliaJson);
                }
            };

            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(ccfoliaJson).then(() => {
                    alert(`ココフォリア用のコマデータをクリップボードにコピーしました！\nココフォリアの盤面で貼り付け（Ctrl+V / Cmd+V）してください。\n\n山札:${player.deck.mountain.length} / 手札:${player.deck.hand.length} / 捨札:${player.deck.discard.length} / 廃棄札:${player.deck.void.length}`);
                }).catch(() => {
                    copyFallback();
                });
            } else {
                copyFallback();
            }
        });
    }

    if (els.btnToggleMode) {
        els.btnToggleMode.addEventListener('click', () => {
            isGeneralMode = !isGeneralMode;
            if (isGeneralMode) {
                els.btnToggleMode.innerText = 'バトルモードに戻す';
                els.btnToggleMode.style.background = '#8e24aa'; // 色を変えて目立たせる
                els.btnAttack.innerText = '一般判定を実行';
                els.btnAttack.style.background = '#8e24aa';
                els.btnReact.style.display = 'none'; // 防御ボタンは隠す
                logMsg('【システム】一般判定モードに切り替えました。手札の効果は無視され、能力値＋強度で判定を行います。', 'important');
            } else {
                els.btnToggleMode.innerText = '一般モード';
                els.btnToggleMode.style.background = '#555';
                els.btnAttack.innerText = '攻撃実行';
                els.btnAttack.style.background = '#1976d2';
                els.btnReact.style.display = 'block'; // 防御ボタンを戻す
                logMsg('【システム】バトルモードに戻りました。', 'important');
            }
        });
    }

    if (els.btnOpenDiscordModal) {
        els.btnOpenDiscordModal.addEventListener('click', () => {
            const savedUrl = localStorage.getItem('discordWebhookUrl');
            if (savedUrl) els.discordWebhookUrl.value = savedUrl;
            els.discordModal.classList.remove('hidden');
        });
    }

    if (els.btnSaveDiscord) {
        els.btnSaveDiscord.addEventListener('click', () => {
            const url = els.discordWebhookUrl.value.trim();
            if (url) {
                localStorage.setItem('discordWebhookUrl', url);
                alert('Discord Webhook URL を保存しました！');
            } else {
                localStorage.removeItem('discordWebhookUrl');
                alert('Discord送信設定を解除しました。');
            }
            els.discordModal.classList.add('hidden');
        });
    }

    if (els.btnCloseDiscordModal) {
        els.btnCloseDiscordModal.addEventListener('click', () => {
            els.discordModal.classList.add('hidden');
        });
    }

    // 一手戻る（直前の状態に復元）
    if (els.btnUndo) {
        els.btnUndo.addEventListener('click', () => {
            if (undoHistory.length <= 1) return;
            isRestoringUndo = true;
            try {
                // 現在の状態を捨て、1つ前の状態を取り出して復元する
                undoHistory.pop();
                const prevState = undoHistory[undoHistory.length - 1];
                restoreBattleState(prevState);
                pendingDamage = 0;
                isGuardStanceActive = false;
                pendingDrawAfterRecover = false;
                logMsg('【一手戻る】処理を1つ前の状態に戻しました。', 'important');
                updateUI();
            } finally {
                isRestoringUndo = false;
                updateUndoButtonUI();
            }
        });
    }

    // リフレッシュ（実行前に「はい／いいえ」の確認モーダルを表示）
    els.btnRefresh.addEventListener('click', () => {
        if (player.deck.hasRefreshed) {
            logMsg('リフレッシュは既に使われています（1ゲーム1回のみ）', 'damage');
            return;
        }
        if (player.deck.discard.length === 0) {
            logMsg('捨札がないためリフレッシュできません。');
            return;
        }

        const overlay = document.createElement('div');
        overlay.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.75); display:flex; justify-content:center; align-items:center; z-index:9999; padding:16px; box-sizing:border-box;';
        const box = document.createElement('div');
        box.style.cssText = 'background:#222; border:1px solid #555; border-radius:10px; padding:20px; text-align:center; width:100%; max-width:320px; box-shadow:0 4px 20px rgba(0,0,0,0.7);';
        box.innerHTML = `
            <div style="color:#ffcc00; font-size:1.1rem; margin-bottom:10px; font-weight:bold;">リフレッシュの確認</div>
            <div style="color:#ddd; font-size:0.85rem; margin-bottom:18px; line-height:1.5;">
                リフレッシュを実行しますか？<br>
                <span style="color:#aaa; font-size:0.75rem;">（捨札 ${player.deck.discard.length}枚 をシャッフルして山札に戻します。<br>※1ゲームに1回のみ使用できます）</span>
            </div>
            <div style="display:flex; gap:10px;">
                <button class="refresh-opt-yes" style="flex:1; padding:12px; font-size:0.95rem; font-weight:bold; background:#1976d2; color:#fff; border:none; border-radius:6px; cursor:pointer;">はい</button>
                <button class="refresh-opt-no" style="flex:1; padding:12px; font-size:0.95rem; font-weight:bold; background:#555; color:#ddd; border:none; border-radius:6px; cursor:pointer;">いいえ</button>
            </div>
        `;
        overlay.appendChild(box);
        document.body.appendChild(overlay);

        const closeOverlay = () => {
            if (overlay.parentNode) document.body.removeChild(overlay);
        };

        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) closeOverlay();
        });
        box.querySelector('.refresh-opt-yes').addEventListener('click', () => {
            closeOverlay();
            const success = player.deck.refresh();
            if (success) {
                logMsg('【リフレッシュ発動】捨札をシャッフルして山札に戻しました！', 'important');
                updateUI();
            } else {
                logMsg('捨札がないためリフレッシュできません。');
            }
        });
        box.querySelector('.refresh-opt-no').addEventListener('click', () => {
            closeOverlay();
        });
    });

    let recoveringCards = new Set();
    let manualRecoveryBonus = { body: 0, int: 0, men: 0 };
    
    // 捨札回収モーダルの手動補正ボタンリスナー（document全体で1回だけ登録する想定だが、動的追加要素ではないためinit時に登録でOK。ここではイベントデリゲーションを利用）
    document.addEventListener('click', (e) => {
        if (e.target.classList.contains('btn-adj-recover')) {
            const stat = e.target.getAttribute('data-stat');
            const val = parseInt(e.target.getAttribute('data-val'));
            if (manualRecoveryBonus[stat] !== undefined) {
                manualRecoveryBonus[stat] += val;
                updateDiscardModalUI();
            }
        }
    });

    function updateDiscardModalUI() {
        const hasHotLimit = player.deck.passives.some(p => p.effect.includes('能力値にダメージを受けていても、回収ポイントが下がらない') && !p.isDisabled);
        const getRecoveryMax = (stat) => hasHotLimit ? stat.maxVal : stat.currentVal;

        const maxBodyBase = getRecoveryMax(player.stats.body);
        const maxIntBase = getRecoveryMax(player.stats.int);
        const maxMenBase = getRecoveryMax(player.stats.men);
        
        let bonusBody = 0, bonusInt = 0, bonusMen = 0;
        
        const parseFullWidthIntLocal = (str) => {
            if (!str) return 0;
            return parseInt(str.replace(/[０-９]/g, s => String.fromCharCode(s.charCodeAt(0) - 0xFEE0)));
        };

        const checkRecoveryBonus = (card, isVoid) => {
            if (card.isDisabled) return;
            const isDiscardOnly = card.effect.includes('捨札にある間') && card.effect.includes('持続');
            const isBattleLong = card.effect.includes('戦闘中持続する') && !card.effect.includes('捨札にある間');
            const isPassive = player.deck.passives.includes(card);
            
            // パッシブまたは条件を満たした持続効果のみ計算
            if (isPassive || isBattleLong || (!isVoid && isDiscardOnly)) {
                const matchAll = card.effect.match(/すべての回収ポイント\s*[＋\+]\s*([0-9０-９]+)/);
                if (matchAll) {
                    const val = parseFullWidthIntLocal(matchAll[1]);
                    bonusBody += val; bonusInt += val; bonusMen += val;
                }
                
                const matchAny = card.effect.match(/回収ポイント[をが]?\s*[＋\+]\s*([0-9０-９]+)/);
                if (matchAny && !matchAll) {
                    const val = parseFullWidthIntLocal(matchAny[1]);
                    bonusBody += val; bonusInt += val; bonusMen += val;
                }
                
                const matchMinus = card.effect.match(/回収ポイント[をが]?\s*[\-ー\-－]\s*([0-9０-９]+)/);
                if (matchMinus) {
                    const val = parseFullWidthIntLocal(matchMinus[1]);
                    bonusBody -= val; bonusInt -= val; bonusMen -= val;
                }
            }
        };

        player.deck.passives.forEach(c => checkRecoveryBonus(c, false));
        player.deck.discard.forEach(c => checkRecoveryBonus(c, false));
        player.deck.void.forEach(c => checkRecoveryBonus(c, true));

        let maxBody = maxBodyBase + bonusBody + manualRecoveryBonus.body;
        let maxInt = maxIntBase + bonusInt + manualRecoveryBonus.int;
        let maxMen = maxMenBase + bonusMen + manualRecoveryBonus.men;
        
        // ウィスプの召喚ボーナス（場にいれば精神回収ポイント＋1）
        const wispCount = player.deck.summons.filter(s => s.card.name === 'ウィスプ').length;
        if (wispCount > 0) {
            maxMen += wispCount;
        }

        // ★回収可能リストの生成
        window._currentRecoverableCards = player.deck.discard.map((card, originalIdx) => ({ card, originalIdx, source: 'discard' }));

        let costBody = 0, costInt = 0, costMen = 0, costAll = 0;
        recoveringCards.forEach(idx => {
            const cardItem = window._currentRecoverableCards[idx];
            if (!cardItem) return;
            const card = cardItem.card;
            let actualCost = getDisplayCost(card, player, true);
            if (card.category.includes('肉体')) costBody += actualCost;
            else if (card.category.includes('知性')) costInt += actualCost;
            else if (card.category.includes('精神')) costMen += actualCost;
            else if (card.category.includes('全て')) costAll += actualCost;
        });
        
        let remB = Math.max(0, maxBody - costBody);
        let remI = Math.max(0, maxInt - costInt);
        let remM = Math.max(0, maxMen - costMen);
        
        while (costAll > 0 && (remB > 0 || remI > 0 || remM > 0)) {
            if (remB > 0) { remB--; costBody++; costAll--; continue; }
            if (remI > 0) { remI--; costInt++; costAll--; continue; }
            if (remM > 0) { remM--; costMen++; costAll--; continue; }
        }
        if (costAll > 0) {
            costBody += costAll; // 余ってしまった場合はとりあえず肉体に足してエラーを出す
        }

        document.getElementById('recover-cost-body').innerText = costBody;
        document.getElementById('recover-max-body').innerText = maxBody;
        document.getElementById('recover-cost-body').style.color = costBody > maxBody ? '#ff5252' : '#fff';

        document.getElementById('recover-cost-int').innerText = costInt;
        document.getElementById('recover-max-int').innerText = maxInt;
        document.getElementById('recover-cost-int').style.color = costInt > maxInt ? '#ff5252' : '#fff';

        document.getElementById('recover-cost-men').innerText = costMen;
        document.getElementById('recover-max-men').innerText = maxMen;
        document.getElementById('recover-cost-men').style.color = costMen > maxMen ? '#ff5252' : '#fff';

        const overLimit = costBody > maxBody || 
                          costInt > maxInt || 
                          costMen > maxMen;
        
        const executeBtn = document.getElementById('btn-execute-recover');
        executeBtn.disabled = overLimit || recoveringCards.size === 0;
        executeBtn.style.opacity = executeBtn.disabled ? '0.5' : '1';

        els.discardList.innerHTML = '';
        if (window._currentRecoverableCards.length === 0) {
            els.discardList.innerHTML = '<p style="color:#aaa;">回収可能なカードがありません</p>';
        } else {
            window._currentRecoverableCards.forEach((cardItem, idx) => {
                const card = cardItem.card;
                const isFromVoid = cardItem.source === 'void';
                const item = document.createElement('div');
                item.className = 'discard-item';
                
                let relatedStat = null;
                if (card.category.includes('肉体')) relatedStat = player.stats.body;
                else if (card.category.includes('知性')) relatedStat = player.stats.int;
                else if (card.category.includes('精神')) relatedStat = player.stats.men;
                else if (card.category.includes('全て')) relatedStat = true;

                if (!relatedStat) {
                    item.style.opacity = '0.5';
                    item.style.cursor = 'not-allowed';
                    item.innerHTML = `
                        <div><strong>${card.name}</strong><br><small style="color:#aaa;">${card.category}</small></div>
                        <div style="text-align:right;">
                            <div>コスト: ${card.cost}</div>
                            <div style="color:#ff5252; font-size:0.7rem;">回収不可カテゴリ</div>
                        </div>
                    `;
                } else {
                    const isSelected = recoveringCards.has(idx);
                    if (isSelected) {
                        item.style.borderColor = '#1976d2';
                        item.style.backgroundColor = 'rgba(25, 118, 210, 0.2)';
                    }
                    
                    const canUseFromDiscard = card.effect.includes('手札にあるように使用できる');
                    const useBtnHtml = canUseFromDiscard ? `<button class="btn btn-action btn-use-discard" data-idx="${idx}" style="font-size:0.7rem; padding:2px 5px; margin-top:5px; width:100%;">捨札から使用</button>` : '';

                    const dCost = getDisplayCost(card, player, true);
                    let costDisplay = `コスト: ${card.cost}`;
                    if (dCost < card.cost) {
                        costDisplay = `コスト: <span style="text-decoration: line-through;">${card.cost}</span> <span style="color:#ffcc00;">${dCost}</span> <span style="color:#ffcc00; font-size:0.7rem;">(軽減適用)</span>`;
                    }

                    item.innerHTML = `
                        <div><strong>${card.name}</strong><br><small style="color:#aaa;">${card.category}</small></div>
                        <div style="text-align:right;">
                            <div>${costDisplay}</div>
                            ${isSelected ? '<div style="color:#4caf50; font-size:0.75rem;">✔ 選択中</div>' : ''}
                            <div style="display:flex; justify-content:flex-end; gap:5px; margin-top:5px;">
                                ${useBtnHtml}
                                <button class="btn btn-secondary btn-return-hand-item" style="font-size:0.7rem; padding:2px 5px;">手札へ</button>
                                <button class="btn btn-danger btn-void-discard-item" style="font-size:0.7rem; padding:2px 5px;">廃棄</button>
                            </div>
                        </div>
                    `;
                    
                    item.addEventListener('click', (e) => {
                        if (e.target.classList.contains('btn-return-hand-item')) {
                            e.stopPropagation();
                            const limit = player.maxHandSize;
                            const newCount = player.deck.hand.length + 1;
                            let msg = `捨札から「${card.name}」を手動で手札に戻しますか？（※英雄のファンファーレ等のバフ効果用）`;
                            if (newCount > limit) {
                                msg = `【警告】手札の上限（${limit}枚）を超えます（回収後: ${newCount}枚）。それでも捨札から「${card.name}」を手札に戻しますか？`;
                            }
                            if (confirm(msg)) {
                                const targetCard = player.deck.discard.splice(idx, 1)[0];
                                player.deck.hand.push(targetCard);
                                logMsg(`味方からの効果等により、捨札から「${targetCard.name}」を手動で手札に戻した。`, 'important');
                                updateDiscardModalUI();
                                updateUI();
                            }
                            return;
                        }

                        if (e.target.classList.contains('btn-void-discard-item')) {
                            e.stopPropagation();
                            if (confirm(`捨札から「${card.name}」を廃棄札へ移動させますか？（敵からの効果用など）`)) {
                                const targetCard = player.deck.discard.splice(idx, 1)[0];
                                player.deck.void.push(targetCard);
                                logMsg(`捨札から「${targetCard.name}」を廃棄した。`);
                                updateDiscardModalUI();
                                updateUI();
                            }
                            return;
                        }

                        if (e.target.classList.contains('btn-use-discard')) {
                            e.stopPropagation();
                            const targetCard = window._currentRecoverableCards[idx].card;
                            targetCard._fromDiscard = true;
                            currentCombo.push(targetCard);
                            logMsg(`【${targetCard.name}】の効果！捨札（または廃棄札）から場に出した！`);
                            els.discardModal.classList.add('hidden');
                            updateUI();
                            return;
                        }
                        
                        if (recoveringCards.has(idx)) recoveringCards.delete(idx);
                        else recoveringCards.add(idx);
                        updateDiscardModalUI();
                    });
                }
                els.discardList.appendChild(item);
            });
        }
    }

    // 捨札回収モーダルを開く共通関数
    function openDiscardRecoveryModal() {

        // チェイスダウンの自動回収
        let autoRecovered = [];
        if (player.initiative > 10) {
            for (let j = player.deck.discard.length - 1; j >= 0; j--) {
                const c = player.deck.discard[j];
                if (c.name === 'チェイスダウン') {
                    player.deck.discard.splice(j, 1);
                    player.deck.hand.push(c);
                    autoRecovered.push(c.name);
                }
            }
        }
        if (autoRecovered.length > 0) {
            logMsg(`【チェイスダウン】イニシアチブ10超過により、捨札から自動回収されました！`, 'important');
            updateUI();
        }
        recoveringCards.clear();
        manualRecoveryBonus = { body: 0, int: 0, men: 0 };
        updateDiscardModalUI();
        els.discardModal.classList.remove('hidden');

        // ライドオンの処理
        const hasRideOn = player.deck.passives.some(p => p.name === 'ライドオン' && !p.isDisabled);
        if (hasRideOn && player.deck.summons.length > 0) {
            const validCards = [...player.deck.discard, ...player.deck.void].filter(c => c.cost <= 3);
            if (validCards.length > 0) {
                window.dispatchEvent(new CustomEvent('requestRecoverCard', {
                    detail: {
                        title: "ライドオンの効果",
                        desc: "捨札または廃棄札から、コスト3以下のカードを1枚選んで手札に加えてください。",
                        playerObj: player,
                        source: 'void_or_discard',
                        filterFunc: (c) => c.cost <= 3,
                        onSelect: (selectedCard) => {
                            player.deck.hand.push(selectedCard);
                            logMsg(`【ライドオン】回収フェイズ効果発動！コスト3以下の「${selectedCard.name}」を手札に回収しました！`, 'important');
                            updateUI();
                            updateDiscardModalUI();
                        }
                    }
                }));
            }
        }
    }

    // 捨札回収モーダルを開く
    els.btnDiscardView.addEventListener('click', () => {
        pendingDrawAfterRecover = false;
        openDiscardRecoveryModal();
    });

    // 廃棄札確認（山札・手札へ戻す）を開く
    els.btnVoidView?.addEventListener('click', () => {
        if (player.deck.void.length === 0) {
            alert('廃棄札がありません。');
            return;
        }
        window.dispatchEvent(new CustomEvent('requestRecoverCard', {
            detail: {
                title: "廃棄札確認",
                desc: "山札に戻すカードを1枚選んでください。（キャンセルする場合は右上の×か外側をクリック）",
                playerObj: player,
                source: 'void',
                filterFunc: (c) => true,
                onSelect: (selectedCard) => {
                    // 山札（deck）の一番下（もしくはシャッフル）に戻す
                    player.deck.mountain.push(selectedCard);
                    logMsg(`廃棄札から「${selectedCard.name}」を山札に戻しました。`);
                    updateUI();
                }
            }
        }));
    });

    document.getElementById('btn-execute-recover').addEventListener('click', () => {
        if (recoveringCards.size === 0) return;
        
        const limit = player.maxHandSize;
        const newCount = player.deck.hand.length + recoveringCards.size;
        if (newCount > limit) {
            alert(`手札の上限（${limit}枚）を超えるため回収できません。\n（現在の手札: ${player.deck.hand.length}枚、選択中: ${recoveringCards.size}枚）`);
            return;
        }
        
        const selectedItems = Array.from(recoveringCards).map(idx => window._currentRecoverableCards[idx]).filter(item => item);
        let recoveredNames = [];
        
        // 元の配列から削除するため、sourceごとに分けて originalIdx の降順でソート
        const discardItems = selectedItems.filter(i => i.source === 'discard').sort((a, b) => b.originalIdx - a.originalIdx);
        const voidItems = selectedItems.filter(i => i.source === 'void').sort((a, b) => b.originalIdx - a.originalIdx);
        
        for (const item of discardItems) {
            player.deck.discard.splice(item.originalIdx, 1);
            player.deck.hand.push(item.card);
            recoveredNames.push(item.card.name);
        }
        for (const item of voidItems) {
            player.deck.void.splice(item.originalIdx, 1);
            player.deck.hand.push(item.card);
            recoveredNames.push(item.card.name);
        }
        

        logMsg(`手札に ${recoveredNames.length}枚 回収しました！<br><small>(${recoveredNames.join(', ')})</small>`);
        els.discardModal.classList.add('hidden');
        
        // パッシブ「戦術解析士」のチェック
        const hasSenjutsu = player.deck.passives.some(p => p.name === '戦術解析士' && !p.isDisabled);
        if (hasSenjutsu) {
            logMsg(`【戦術解析士】情報のアドバンテージ！<br><span style="color:#ffcc00; font-weight:bold;">※任意の対象の手札1枚を公開状態にしてください！</span><br>（公開状態にした場合は、画面下部の「敵手札オープン中」にチェックを入れてください）`, 'important');
        }
        
        // まず基本の回収分を画面に反映
        updateUI();

        const shouldDrawAfter = pendingDrawAfterRecover;
        pendingDrawAfterRecover = false;
        
        // パッシブ「武術家 / 鉄鋼獣身」のチェック (追加回収)
        const hasBujutsuka = player.deck.passives.some(p => (p.name === '武術家' || p.effect.includes('回収タイミングで肉体カテゴリーのコスト3以下')) && !p.isDisabled);
        let openedBujutsuka = false;
        if (hasBujutsuka) {
            const validCards = player.deck.discard.filter(c => c.category.includes('肉体') && c.cost <= 3);
            if (validCards.length > 0) {
                openedBujutsuka = true;
                window.dispatchEvent(new CustomEvent('requestRecoverCard', {
                    detail: { 
                        playerObj: player,
                        title: "【武術家 / 鉄鋼獣身】追加回収",
                        desc: "肉体カテゴリのコスト3以下のカードを1枚追加で手札に回収できます。（外側クリックでキャンセル）",
                        filterFunc: c => c.category.includes('肉体') && c.cost <= 3,
                        onSelect: (card) => {
                            player.deck.hand.push(card);
                            logMsg(`【パッシブ効果】追加回収発動！「${card.name}」を手札に戻しました！`, 'important');
                            // 手札補充からの遷移時は追加回収後に残りをドロー
                            if (shouldDrawAfter) executeDrawToMax(true);
                        },
                        onSkip: () => {
                            if (shouldDrawAfter) executeDrawToMax(true);
                        }
                    }
                }));
            }
        }

        // 手札補充から捨札回収へ遷移した場合、残りを山札から手札上限まで補充する
        if (shouldDrawAfter && !openedBujutsuka) {
            executeDrawToMax(true);
        }
    });
    
    els.btnCloseDiscard.addEventListener('click', () => {
        pendingDrawAfterRecover = false;
        els.discardModal.classList.add('hidden');
        updateUI();
    });
    
    const btnCloseDiscardBottom = document.getElementById('btn-close-discard-bottom');
    if (btnCloseDiscardBottom) {
        btnCloseDiscardBottom.addEventListener('click', () => {
            pendingDrawAfterRecover = false;
            els.discardModal.classList.add('hidden');
            updateUI();
        });
    }

    // カード詳細モーダル
    els.btnCloseModal.addEventListener('click', () => {
        els.modal.classList.add('hidden');
    });

    const btnDiscardCard = document.getElementById('btn-discard-card');
    if (btnDiscardCard) {
        btnDiscardCard.addEventListener('click', () => {
            if (selectedCardIndex !== null) {
                const card = player.deck.hand[selectedCardIndex];
                player.deck.hand.splice(selectedCardIndex, 1);
                player.deck.discard.push(card);
                logMsg(`手札から「${card.name}」を捨札に送りました。`);
                els.modal.classList.add('hidden');
                updateUI();
            }
        });
    }

    const btnVoidCard = document.getElementById('btn-void-card');
    if (btnVoidCard) {
        btnVoidCard.addEventListener('click', () => {
            if (selectedCardIndex !== null) {
                const card = player.deck.hand[selectedCardIndex];
                player.deck.hand.splice(selectedCardIndex, 1);
                player.deck.void.push(card);
                logMsg(`手札から「${card.name}」を廃棄札に送りました。`);
                els.modal.classList.add('hidden');
                updateUI();
            }
        });
    }

    // 配置済み召喚ユニットを捨札へ送るボタン
    const btnSummonToDiscard = document.getElementById('btn-summon-to-discard');
    if (btnSummonToDiscard) {
        btnSummonToDiscard.addEventListener('click', () => {
            if (selectedSummonIndex !== null && player.deck.summons[selectedSummonIndex]) {
                const s = player.deck.summons[selectedSummonIndex];
                if (confirm(`召喚ユニット「${s.card.name}」を捨札に移動してよろしいですか？`)) {
                    player.deck.summons.splice(selectedSummonIndex, 1);
                    if (s.card.isChimera && s.card.originalCards) {
                        // 合成獣の場合、素材カードを全て捨札へ
                        s.card.originalCards.forEach(c => player.deck.discard.push(c));
                        logMsg(`合成獣「${s.card.name}」の素材カードを全て捨札へ移動しました。`, 'important');
                    } else {
                        player.deck.discard.push(s.card);
                        logMsg(`召喚ユニット「${s.card.name}」を捨札へ送りました。`);
                    }
                    selectedSummonIndex = null;
                    els.modal.classList.add('hidden');
                    updateUI();
                }
            }
        });
    }

    if (els.btnTriggerPassive) {
        els.btnTriggerPassive.addEventListener('click', () => {
            if (selectedCardIndex !== null) {
                let passiveCard = null;
                if (selectedCardIndex >= 0) {
                    passiveCard = player.deck.passives[selectedCardIndex];
                } else {
                    const cardName = els.mTitle.innerText;
                    passiveCard = player.deck.summons.find(s => s.card.name === cardName)?.card;
                    if (!passiveCard) passiveCard = player.deck.passives.find(p => p.name === cardName);
                }
                
                if (!passiveCard) return;
                
                els.modal.classList.add('hidden'); // 詳細モーダルを閉じる


                if (passiveCard.name === 'リアクティブアーマー') {
                    const pIdx = player.deck.passives.findIndex(p => p === passiveCard);
                    if (pIdx > -1) {
                        player.deck.passives.splice(pIdx, 1);
                        player.deck.void.push(passiveCard);
                        logMsg(`【リアクティブアーマー】効果を発動！ダメージ以外の不利な効果を全て無効化し、自身は廃棄札に移動した！`, 'important');
                        updateUI();
                    }
                    els.modal.classList.add('hidden');
                    return;
                }
                if (passiveCard.name === '武具錬成') {
                    logMsg(`【武具錬成】効果を対象に共有しました！<br><span style="color:#ffcc00; font-size:0.9rem;">（対象の攻撃ダメージ＋1、または受けるダメージ1点軽減）</span>`, 'important');
                    return;
                }

                if (passiveCard.name === '『不死者』') {
                    if (player._undeadUsed) {
                        alert('この効果は1ラウンドに1回しか使用できません。');
                        return;
                    }
                    const voidCards = player.deck.void.filter(c => c.cost <= 3);
                    if (voidCards.length === 0) {
                        alert('廃棄札にコスト3以下のカードがありません。');
                        return;
                    }
                    
                    window.dispatchEvent(new CustomEvent('requestRecoverCard', {
                        detail: {
                            title: "『不死者』：無償回収",
                            desc: "手札に戻すカードを1枚選んでください。",
                            playerObj: player,
                            source: 'void',
                            filterFunc: (c) => c.cost <= 3,
                            onSelect: (selectedCard) => {
                                player.deck.hand.push(selectedCard);
                                player._undeadUsed = true;
                                logMsg(`【『不死者』の効果】廃棄札から「${selectedCard.name}」を無償で手札に戻しました！`, 'important');
                                updateUI();
                            }
                        }
                    }));
                    return;
                }

                if (passiveCard.name === 'サイオマンサー') {
                    if (player.deck.hasUsedCyomancer) {
                        alert('この効果は1ラウンドに1回しか使用できません。（手札補充でラウンドが更新されます）');
                        return;
                    }
                    if (player.deck.mountain.length === 0) {
                        alert('山札がありません。');
                        return;
                    }
                    const drawn = player.deck.draw(1);
                    if (drawn > 0) {
                        logMsg(`【サイオマンサー】の効果で山札から1枚ドローしました！`, 'important');
                        player.deck.hasUsedCyomancer = true;
                        updateUI();
                    }
                    return;
                }

                                if (passiveCard.name === '機工士') {
                    if (passiveCard.hasUsed) {
                        alert('機工士の効果は戦闘中に1度しか使えません。');
                        return;
                    }
                    
                    const targets = player.deck.void.filter(c => (c.category.includes('召喚') || c.effect.includes('召喚・攻') || c.effect.includes('召喚　攻') || c.effect.includes('召喚 攻')) && c.cost <= 3);
                    if (targets.length === 0) {
                        alert('廃棄札にコスト3以下の召喚ユニットがありません。');
                        return;
                    }
                    
                    let recoveredNames = [];
                    // 後ろからループしてspliceする安全策か、あるいは対象外のカードだけをvoidに残す方法
                    player.deck.void = player.deck.void.filter(c => {
                        if (targets.includes(c)) {
                            player.deck.hand.push(c);
                            recoveredNames.push(c.name);
                            return false; // voidから削除
                        }
                        return true;
                    });
                    
                    logMsg(`【機工士】の効果発動！廃棄札からコスト3以下の召喚ユニット（${recoveredNames.join('、')}）を全て手札に戻しました！`, 'important');
                    passiveCard.hasUsed = true;
                    els.modal.classList.add('hidden');
                    updateUI();
                    return;
                }
                                if (passiveCard.name === 'ライドオン') {
                    if (player.deck.summons.length === 0) {
                        alert('場に召喚ユニットがいません！');
                        return;
                    }
                    window.dispatchEvent(new CustomEvent('requestRecoverCard', {
                        detail: {
                            title: "ライドオンの効果",
                            desc: "捨札または廃棄札から、コスト3以下のカードを1枚選んで手札に加えてください。",
                            playerObj: player,
                            source: 'void_or_discard',
                            filterFunc: (c) => c.cost <= 3,
                            onSelect: (selectedCard) => {
                                player.deck.hand.push(selectedCard);
                                logMsg(`【ライドオン】の効果で、コスト3以下の「${selectedCard.name}」を手札に回収しました！`, 'important');
                                updateUI();
                            }
                        }
                    }));
                    els.modal.classList.add('hidden');
                    return;
                }
                if (passiveCard.name === 'バディビースト' || passiveCard.name === '相棒の獣' || passiveCard.name === '相棒の鳥' || passiveCard.name === '相棒の竜' || passiveCard.name === 'アニマビークル') {
                    const pIdx = player.deck.passives.findIndex(p => p === passiveCard);
                    if (!canSummonCard(passiveCard, player)) return;
                    if (pIdx > -1) {
                        player.deck.passives.splice(pIdx, 1);
                        player.deck.summons.push({ card: passiveCard, stance: 'both' });
                        logMsg(`【${passiveCard.name}】自身を召喚エリアに配置しました！`, 'important');
                        els.modal.classList.add('hidden');
                        updateUI();
                    }
                    return;
                }
                
                if (passiveCard.name === '金の加護') {
                    const passiveVoidCards = player.deck.void.filter(c => c.category.includes('パッシブ'));
                    if (passiveVoidCards.length === 0) {
                        alert('廃棄札の中にパッシブカテゴリーのカードがありません。');
                        return;
                    }
                    
                    window.dispatchEvent(new CustomEvent('requestRecoverCard', {
                        detail: {
                            title: "金の加護：山札に戻すカードを選択",
                            desc: "廃棄札からパッシブカードを1枚選んでください。",
                            playerObj: player,
                            source: 'void',
                            filterFunc: (c) => c.category.includes('パッシブ'),
                            onSelect: (recoveredCard) => {
                                // 山札に戻す（シャッフルするわけではないが、一番下でも上でもシステム上山札に入ればドローできるようになる。末尾に追加。）
                                player.deck.mountain.push(recoveredCard);
                                
                                // 金の加護自身を廃棄札へ移動
                                const pIdx = player.deck.passives.indexOf(passiveCard);
                                if (pIdx > -1) {
                                    player.deck.passives.splice(pIdx, 1);
                                }
                                player.deck.void.push(passiveCard);
                                
                                logMsg(`【金の加護】効果発動！廃棄札から「${recoveredCard.name}」を山札に戻しました。<br><small>※金の加護は使用されたため廃棄札に移動しました。</small>`, 'important');
                                updateUI();
                            }
                        }
                    }));
                    return;
                }

                if (passiveCard.name === '千里眼') {
                    if (player.deck.mountain.length === 0) {
                        alert('山札にカードがありません。');
                        return;
                    }
                    window.dispatchEvent(new CustomEvent('requestRecoverCard', {
                        detail: {
                            title: "千里眼：山札から手札に加えるカードを選択",
                            desc: "山札から任意のカードを1枚選んで手札に加えてください。（使用後、千里眼は廃棄札へ移動します）",
                            playerObj: player,
                            source: 'mountain',
                            filterFunc: () => true,
                            onSelect: (selectedCard) => {
                                player.deck.hand.push(selectedCard);
                                player.deck.shuffle(player.deck.mountain);

                                const pIdx = player.deck.passives.indexOf(passiveCard);
                                if (pIdx > -1) {
                                    player.deck.passives.splice(pIdx, 1);
                                }
                                player.deck.void.push(passiveCard);

                                logMsg(`【千里眼】効果発動！山札から「${selectedCard.name}」を手札に加え、山札をシャッフルしました。<br><small>※千里眼は使用されたため廃棄札に移動しました。</small>`, 'important');
                                updateUI();
                            }
                        }
                    }));
                    els.modal.classList.add('hidden');
                    return;
                }

                if (passiveCard.name === 'ファミリア') {
                    if (player.deck.mountain.length === 0) {
                        alert('山札にカードがありません。');
                        return;
                    }
                    window.dispatchEvent(new CustomEvent('requestRecoverCard', {
                        detail: {
                            title: "ファミリア：召喚ユニットを選択",
                            desc: "山札から「召喚」の効果を持つコスト3以下のカードを1枚選んでください。（※召喚コストに含まれません）",
                            playerObj: player,
                            source: 'mountain',
                            filterFunc: (c) => c.cost <= 3 && (c.category.includes('召喚') || c.effect.includes('召喚・攻') || c.effect.includes('召喚　攻') || c.effect.includes('召喚 攻')),
                            onSelect: (selectedCard) => {
                                const initStance = (selectedCard.effect.includes('攻撃行動を行わない') || selectedCard.name === 'セントリードローン') ? 'defend' : ((selectedCard.effect.includes('このユニットは1ターンの間に攻撃と防御を1回ずつ行うことができる') || selectedCard.effect.includes('このユニットは攻撃と防御を1回ずつ行うことができる')) ? 'both' : 'attack');

                                // ファミリアで配置されたユニットは召喚コストに含まれない
                                player.deck.summons.push({ card: selectedCard, stance: initStance, isFamiliar: true });
                                player.deck.shuffle(player.deck.mountain);
                                logMsg(`【ファミリア】効果発動！山札からコスト3以下の「${selectedCard.name}」を永続召喚しました！（※召喚コスト対象外）`, 'important');
                            }
                        }
                    }));
                    return;
                }

                if (passiveCard.name === 'ノーム') {
                    const summonIdx = player.deck.summons.findIndex(s => s.card.name === 'ノーム');
                    if (summonIdx > -1) {
                        const nohmCard = player.deck.summons[summonIdx].card;
                        player.deck.summons.splice(summonIdx, 1);
                        player.deck.void.push(nohmCard); handleSummonVoided(player, nohmCard);
                        logMsg(`【ノーム】ユニットを廃棄して効果発動！<br><span style="color:#00ffff; font-weight:bold;">※ダメージを15点軽減した！</span>`, 'important');
                        updateUI();
                    }
                    return;
                }

                if (passiveCard.name === 'エレメンタラー') {
                    if (player.deck.summons.length === 0) {
                        alert('場に召喚ユニットがいません。');
                        return;
                    }
                    const overlay = document.createElement('div');
                    overlay.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.8); z-index:9999; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:20px;';
                    
                    const title = document.createElement('h3');
                    title.innerText = '強化するユニットを選択';
                    title.style.color = '#fff';
                    title.style.marginBottom = '20px';
                    overlay.appendChild(title);
                    
                    player.deck.summons.forEach((s, idx) => {
                        const btn = document.createElement('button');
                        btn.className = 'btn btn-primary';
                        btn.style.cssText = 'margin:10px; width:80%; padding:10px; font-size:1.1rem; text-align:center;';
                        btn.innerText = s.card.name;
                        btn.addEventListener('click', () => {
                            s.elementalerBuff = (s.elementalerBuff || 0) + 1;
                            
                            // エレメンタラーをパッシブから削除して廃棄札へ
                            const pIdx = player.deck.passives.findIndex(p => p === passiveCard);
                            if (pIdx > -1) {
                                const elemCard = player.deck.passives[pIdx];
                                player.deck.passives.splice(pIdx, 1);
                                player.deck.void.push(elemCard);
                                logMsg(`【エレメンタラー】効果適用！「${s.card.name}」の攻/防を＋2しました。（※エレメンタラーを下に重ねてください）`, 'important');
                            }
                            
                            document.body.removeChild(overlay);
                            els.modal.classList.add('hidden');
                            updateUI();
                        });
                        overlay.appendChild(btn);
                    });
                    
                    const cancelBtn = document.createElement('button');
                    cancelBtn.className = 'btn btn-secondary';
                    cancelBtn.style.cssText = 'margin-top:20px; padding:5px 20px;';
                    cancelBtn.innerText = 'キャンセル';
                    cancelBtn.addEventListener('click', () => {
                        document.body.removeChild(overlay);
                    });
                    overlay.appendChild(cancelBtn);
                    
                    document.body.appendChild(overlay);
                    return;
                }

                if (passiveCard.name === 'シルフ') {
                    const summonIdx = player.deck.summons.findIndex(s => s.card.name === 'シルフ');
                    if (summonIdx > -1) {
                        const sylphCard = player.deck.summons[summonIdx].card;
                        player.deck.summons.splice(summonIdx, 1);
                        player.deck.void.push(sylphCard);
                        logMsg(`【シルフ】ユニットを廃棄札に送って効果発動！<br><span style="color:#00ffff; font-weight:bold;">※任意の全ての対象のイニシアチブを＋5してください！</span>`, 'important');
                        updateUI();
                    }
                    return;
                }

                if (passiveCard.name === '共同戦線') {
                    if (player.deck.hasUsedKyoudousensen) {
                        alert('【共同戦線】の効果は1ラウンドに1回しか使用できません。（手札補充でラウンドが更新されます）');
                        return;
                    }
                    logMsg(`【共同戦線】効果発動！<br><span style="color:#ffcc00; font-weight:bold;">※味方の捨札にあるコスト4以下のカード1枚を指定し、自身がコストを支払う（能力値を消費する）ことで即座に使用してください！<br>（手動で能力値を消費し、使用処理を行ってください）</span>`, 'important');
                    player.deck.hasUsedKyoudousensen = true;
                    updateUI();
                    return;
                }

                if (passiveCard.name === '『ブーステッド』') {
                    if (player._boostedUsed) {
                        alert('『ブーステッド』の効果は既に使われています。');
                        return;
                    }
                    const statList = ['肉体', '知性', '精神'];
                    const chosen = prompt("上昇させる能力値を選択してください（肉体、知性、精神のいずれかを入力）：", "肉体");
                    if (chosen && statList.includes(chosen)) {
                        if (chosen === '肉体') { player.stats.body.maxVal += 2; player.stats.body.currentVal += 2; }
                        if (chosen === '知性') { player.stats.int.maxVal += 2; player.stats.int.currentVal += 2; }
                        if (chosen === '精神') { player.stats.men.maxVal += 2; player.stats.men.currentVal += 2; }
                        
                        player._boostedUsed = true;
                        logMsg(`【『ブーステッド』効果発動】<br><span style="color:#ffcc00; font-weight:bold;">任意の能力値「${chosen}」の最大値・現在値が ＋2 された！</span>`, 'important');
                        updateUI();
                    } else if (chosen) {
                        alert('無効な入力です。肉体、知性、精神のいずれかを入力してください。');
                    }
                    return;
                }

                if (passiveCard.name === '『キメラドライブ』') {
                    if (player.deck.summons.length < 2) {
                        alert('合成するには、召喚エリアに2体以上のユニットが必要です。');
                        return;
                    }
                    
                    const synthesisConfirm = confirm(`【『キメラドライブ』】
現在配置されている全ての召喚ユニットを合成しますか？
（合成されたユニットは1体として扱われ、コスト・攻撃・防御が合算されます。また1ラウンドの間に攻撃と防御を1回ずつ行えます）`);
                    
                    if (synthesisConfirm) {
                        let totalCost = 0;
                        let totalAtk = 0;
                        let totalDef = 0;
                        const originalCards = [];
                        
                        // 合算処理（効果文は「召喚・攻X / Y」形式）
                        player.deck.summons.forEach(s => {
                            totalCost += s.card.cost;
                            const atkDefMatch = s.card.effect.match(/攻([0-9０-９]+)\s*[/／]\s*([0-9０-９]+)/);
                            if (atkDefMatch) {
                                totalAtk += parseInt(atkDefMatch[1], 10);
                                totalDef += parseInt(atkDefMatch[2], 10);
                            }
                            originalCards.push(s.card);
                        });
                        
                        // 全召喚ユニットを消去
                        player.deck.summons = [];
                        
                        // 合成獣オブジェクトの生成
                        const chimeraCard = {
                            name: '【合成獣（キメラ）】',
                            category: '召喚',
                            cost: totalCost,
                            strength: 0,
                            effect: `召喚・攻${totalAtk}／防${totalDef}<br>※『キメラドライブ』によって合成されたユニット。1ターンの間に攻撃と防御を1回ずつ行うことができる。<br>※このユニットが破壊された、または廃棄された場合、合成素材となった元のカードはすべて廃棄札へ移動する。`,
                            isChimera: true,
                            originalCards: originalCards
                        };
                        
                        player.deck.summons.push({ card: chimeraCard, stance: 'both' });
                        logMsg(`【『キメラドライブ』効果発動】<br><span style="color:#ffcc00; font-weight:bold;">配置されていた全ての召喚ユニットが合成され、1体の『合成獣（キメラ）』となった！（耐久コスト:${totalCost} / 攻:${totalAtk} / 防:${totalDef}）</span>`, 'important');
                        updateUI();
                    }
                    return;
                }

                if (passiveCard.name === '『アポクリファ』') {
                    window.dispatchEvent(new CustomEvent('requestRecoverCard', {
                        detail: {
                            title: "『アポクリファ』：ユニットを召喚",
                            desc: "山札（全カードリスト）から「召喚」カードを1枚指定して、召喚エリアに配置します。",
                            playerObj: player,
                            source: 'all',
                            filterFunc: (c) => c.category.includes('召喚') || c.effect.includes('召喚'),
                            onSelect: (selectedCard) => {
                                if (!canSummonCard(selectedCard, player)) return;
                                // 召喚時のスタンス判定
                                let initStance = 'attack'; // デフォルトは攻撃
                                if (selectedCard.effect.includes('召喚・防')) {
                                    initStance = 'defend';
                                } else if (selectedCard.effect.includes('召喚・攻') || selectedCard.effect.includes('召喚　攻') || selectedCard.effect.includes('召喚 攻')) {
                                    initStance = 'attack';
                                }
                                if (selectedCard.effect.includes('1ターンの間に攻撃と防御を1回ずつ行うことができる')) {
                                    initStance = 'both';
                                }
                                
                                player.deck.summons.push({ card: selectedCard, stance: initStance, isApocrypha: true });
                                logMsg(`【『アポクリファ』効果発動】<br><span style="color:#00ffff; font-weight:bold;">データベースから「${selectedCard.name}」（コスト:${selectedCard.cost}）を指定して召喚した！<br>※配置中、ダメージ＋${selectedCard.cost}・ダメージ軽減＋${selectedCard.cost}を得ます。</span>`, 'important');
                                updateUI();
                            }
                        }
                    }));
                    return;
                }
                
                if (passiveCard.name === 'サラマンダー') {
                    const summonIdx = player.deck.summons.findIndex(s => s.card.name === 'サラマンダー');
                    if (summonIdx > -1) {
                        const salamanderCard = player.deck.summons[summonIdx].card;
                        player.deck.summons.splice(summonIdx, 1);
                        player.deck.void.push(salamanderCard); handleSummonVoided(player, salamanderCard);
                        logMsg(`【サラマンダー】ユニットを廃棄札に送って効果発動！<br><span style="color:#ff5252; font-weight:bold;">※ダメージ＋9！この攻撃にはリアクションできない！</span>`, 'important');
                        updateUI();
                    }
                    return;
                }

                if (passiveCard.name === 'ウンディーネ') {
                    const summonIdx = player.deck.summons.findIndex(s => s.card.name === 'ウンディーネ');
                    if (summonIdx > -1) {
                        const undineCard = player.deck.summons[summonIdx].card;
                        player.deck.summons.splice(summonIdx, 1);
                        player.deck.void.push(undineCard); handleSummonVoided(player, undineCard);
                        logMsg(`【ウンディーネ】ユニットを廃棄札に送って効果発動！`, 'important');
                        
                        let remainingCount = 2;
                        const showUndineModal = () => {
                            const validCards = player.deck.void.filter(c => c !== undineCard);
                            if (validCards.length === 0) {
                                if (remainingCount === 2) logMsg(`戻せる廃棄札がありませんでした。`);
                                updateUI();
                                return;
                            }
                            window.dispatchEvent(new CustomEvent('requestRecoverCard', {
                                detail: {
                                    title: `ウンディーネ (残り枠: ${remainingCount}枚)`,
                                    desc: `山札に戻す廃棄札を選んでください。（右上の×で終了）`,
                                    playerObj: player,
                                    source: 'void',
                                    filterFunc: (c) => c !== undineCard,
                                    onSelect: (selectedCard) => {
                                        player.deck.mountain.push(selectedCard);
                                        logMsg(`廃棄札から「${selectedCard.name}」を山札に戻した！`);
                                        remainingCount--;
                                        if (remainingCount > 0) {
                                            setTimeout(showUndineModal, 100);
                                        } else {
                                            updateUI();
                                        }
                                    }
                                }
                            }));
                        };
                        showUndineModal();
                    }
                    return;
                }

                if (passiveCard.name === 'ハンドヘルドコンピュータ') {
                    if (player.deck.mountain.length < 2) {
                        alert('山札が2枚未満のため確認できません。');
                        return;
                    }
                    const card1 = player.deck.mountain[0];
                    const card2 = player.deck.mountain[1];
                    
                    document.getElementById('handheld-card1-name').innerText = card1.name;
                    document.getElementById('handheld-card2-name').innerText = card2.name;
                    
                    // 初期状態として、1枚目を上、2枚目も上（元の順序のまま）とする
                    let pos1 = 'top';
                    let pos2 = 'top';
                    
                    const updateBtnStyles = () => {
                        document.getElementById('btn-hc-c1-top').className = pos1 === 'top' ? 'btn btn-primary' : 'btn btn-secondary';
                        document.getElementById('btn-hc-c1-bottom').className = pos1 === 'bottom' ? 'btn btn-primary' : 'btn btn-secondary';
                        document.getElementById('btn-hc-c2-top').className = pos2 === 'top' ? 'btn btn-primary' : 'btn btn-secondary';
                        document.getElementById('btn-hc-c2-bottom').className = pos2 === 'bottom' ? 'btn btn-primary' : 'btn btn-secondary';
                    };
                    updateBtnStyles();
                    
                    document.getElementById('btn-hc-c1-top').onclick = () => { pos1 = 'top'; updateBtnStyles(); };
                    document.getElementById('btn-hc-c1-bottom').onclick = () => { pos1 = 'bottom'; updateBtnStyles(); };
                    document.getElementById('btn-hc-c2-top').onclick = () => { pos2 = 'top'; updateBtnStyles(); };
                    document.getElementById('btn-hc-c2-bottom').onclick = () => { pos2 = 'bottom'; updateBtnStyles(); };
                    
                    document.getElementById('btn-handheld-confirm').onclick = () => {
                        // 山札から2枚を取り出す
                        const c1 = player.deck.mountain.shift();
                        const c2 = player.deck.mountain.shift();
                        
                        // 下に置くカードと上に置くカードに分ける
                        const toBottom = [];
                        const toTop = [];
                        
                        if (pos1 === 'top') toTop.push(c1); else toBottom.push(c1);
                        if (pos2 === 'top') toTop.push(c2); else toBottom.push(c2);
                        
                        // 下に戻す
                        toBottom.forEach(c => player.deck.mountain.push(c));
                        
                        // 上に戻す（後から入れたものが上に来るように逆順にunshift）
                        // ※例：1枚目も2枚目も上の場合、toTop = [c1, c2]。元の順序にするには c2 を先に入れ、c1 を後に入れるか、単純に配列として結合するか。
                        // Array.prototype.unshift は可変長引数で渡した要素をそのままの順序で先頭に追加する
                        if (toTop.length > 0) {
                            player.deck.mountain.unshift(...toTop);
                        }
                        
                        document.getElementById('handheld-modal').classList.add('hidden');
                        logMsg('【ハンドヘルドコンピュータ】山札の上から2枚を確認し、戻しました。', 'important');
                        updateUI();
                    };
                    
                    document.getElementById('handheld-modal').classList.remove('hidden');
                    return;
                }

                if (passiveCard.name === '錬成の法') {
                    if (player.deck.hand.length === 0) {
                        alert('捨てる手札がありません。');
                        return;
                    }
                    if (player.deck.void.length === 0) {
                        alert('廃棄札がありません。');
                        return;
                    }

                    // まず捨てる手札を選ぶ
                    window.dispatchEvent(new CustomEvent('requestRecoverCard', {
                        detail: {
                            title: "錬成の法：捨てる手札を選択",
                            desc: "捨札にする手札を1枚選んでください。",
                            playerObj: player,
                            source: 'hand',
                            filterFunc: (c) => true,
                            onSelect: (discardedCard) => {
                                player.deck.discard.push(discardedCard); // 選択した手札を捨札へ
                                
                                // 次に、回収する廃棄札を選ぶ（捨てたカードのコスト以下）
                                setTimeout(() => {
                                    window.dispatchEvent(new CustomEvent('requestRecoverCard', {
                                        detail: {
                                            title: "錬成の法：回収する廃棄札を選択",
                                            desc: `コスト ${discardedCard.cost} 以下のカードを選んでください。`,
                                            playerObj: player,
                                            source: 'void',
                                            filterFunc: (c) => c.cost <= discardedCard.cost,
                                            onSelect: (recoveredCard) => {
                                                player.deck.hand.push(recoveredCard); // 回収
                                                // 錬成の法自身をパッシブから捨札へ移動
                                                const passiveIdx = player.deck.passives.indexOf(passiveCard);
                                                if (passiveIdx > -1) {
                                                    player.deck.passives.splice(passiveIdx, 1);
                                                    player.deck.discard.push(passiveCard);
                                                }
                                                logMsg(`【錬成の法】効果発動！手札の「${discardedCard.name}」を捨て、廃棄札から「${recoveredCard.name}」を手札に加えました！<br><small>※錬成の法は使用されたため捨札に移動しました。</small>`, 'important');
                                                updateUI();
                                            }
                                        }
                                    }));
                                }, 100);
                            }
                        }
                    }));
                    return; // 発動フローに入ったのでリターン
                }

                if (passiveCard.name === '錬金術師') {
                    if (player._alchemistUsed) {
                        alert('錬金術師の効果は1ラウンドに1回までです。');
                        return;
                    }
                    if (player.deck.hand.length === 0) {
                        alert('捨てる手札がありません。');
                        return;
                    }
                    if (player.deck.discard.length === 0) {
                        alert('捨札がありません。');
                        return;
                    }

                    // まず捨てる手札を選ぶ
                    window.dispatchEvent(new CustomEvent('requestRecoverCard', {
                        detail: {
                            title: "錬金術師：捨てる手札を選択",
                            desc: "捨てる手札を1枚選んでください。",
                            playerObj: player,
                            source: 'hand',
                            filterFunc: (c) => true,
                            onSelect: (discardedCard) => {
                                player.deck.discard.push(discardedCard); // 選択した手札を捨札へ
                                
                                // 次に、回収する捨札を選ぶ（捨てたカードのコスト以下）
                                setTimeout(() => {
                                    window.dispatchEvent(new CustomEvent('requestRecoverCard', {
                                        detail: {
                                            title: "錬金術師：回収する捨札を選択",
                                            desc: `コスト ${discardedCard.cost} 以下のカードを選んでください。`,
                                            playerObj: player,
                                            source: 'discard',
                                            filterFunc: (c) => c.cost <= discardedCard.cost,
                                            onSelect: (recoveredCard) => {
                                                player.deck.hand.push(recoveredCard); // 回収
                                                player._alchemistUsed = true; // 1ラウンド1回の制限フラグ
                                                logMsg(`【錬金術師】効果発動！手札の「${discardedCard.name}」を捨て、捨札から「${recoveredCard.name}」を回収しました！`, 'important');
                                                updateUI();
                                            }
                                        }
                                    }));
                                }, 100);
                            }
                        }
                    }));
                }
            }
        });
    }
    


function canSummonCard(card, player) {
    let statVal = 0;
    let statName = "";
    
    // 指定能力値はプレイヤーの最も高い能力値を使用する
    const body = player.stats.body.maxVal;
    const intVal = player.stats.int.maxVal;
    const men = player.stats.men.maxVal;
    statVal = Math.max(body, intVal, men);
    
    if (statVal === body) statName = "最も高い能力値(肉体)";
    else if (statVal === intVal) statName = "最も高い能力値(知性)";
    else statName = "最も高い能力値(精神)";

    // 既に場に出ている召喚ユニットのコスト合計（ファミリア効果で配置されたユニットは除外）
    let currentSummonCost = 0;
    player.deck.summons.forEach(s => {
        if (s.isFamiliar) return;
        currentSummonCost += s.card.cost;
    });

    // 発動中のコンボ（これから召喚される予定のカード）のコストも加算
    if (typeof currentCombo !== 'undefined') {
        currentCombo.forEach(c => {
            if (c.category.includes('召喚') || c.effect.includes('召喚・攻') || c.effect.includes('召喚　攻') || c.effect.includes('召喚 攻')) {
                currentSummonCost += c.cost;
            }
        });
    }

    let summonerBonus = 0;
    if (player.deck && player.deck.passives) {
        const hasSummoner = player.deck.passives.some(p => p.name === '召喚士' && !p.isDisabled);
        if (hasSummoner) {
            summonerBonus = 2;
        }
    }

    const limit = statVal + player.level + summonerBonus;
    const totalCost = currentSummonCost + card.cost;

    if (totalCost > limit) {
        let limitDetails = `指定能力値[${statName}]＋レベル`;
        if (summonerBonus > 0) limitDetails += `＋召喚士ボーナス`;
        alert(`【召喚不可】\n召喚ユニットの合計コスト(${totalCost})が、${limitDetails}の上限(${limit})を超えてしまうため、「${card.name}」を召喚できません。\n（※現在の盤面・発動待機の合計コスト: ${currentSummonCost} / 追加コスト: ${card.cost}）`);
        return false;
    }
    return true;
}
    els.btnUseCard.addEventListener('click', () => {
        try {
        if (selectedCardIndex !== null) {
            const card = selectedCardSource === 'psychometry' 
                ? player.deck.mountain[selectedCardIndex] 
                : player.deck.hand[selectedCardIndex];

            // パッシブカード（山札・捨札等から手札に来た場合）はコンボに入れずパッシブ装備エリアへ直接配置する
            if (card && card.category && card.category.includes('パッシブ')) {
                if (selectedCardSource === 'psychometry') {
                    player.deck.mountain.splice(selectedCardIndex, 1);
                } else {
                    player.deck.hand.splice(selectedCardIndex, 1);
                }
                delete card.isDisabled;
                player.deck.passives.push(card);
                logMsg(`【パッシブ配置】「${card.name}」をパッシブ装備エリアに配置しました！`, 'important');
                els.modal.classList.add('hidden');
                updateUI();
                return;
            }

            // バトルモード時はリアクションカードの通常使用を禁止する（防御/被弾から使用する。ただし『約束された呪い』は攻撃効果のため許可）
            if (!isGeneralMode && card && card.category && card.category.includes('リアクション') && card.name !== '『約束された呪い』') {
                alert('リアクションカードは通常使用できません。「防御/被弾」から使用してください。');
                return;
            }

            // 配置必須パッシブのチェック（『アポクリファ』／『スティグマ』）
            if (card && (card.name === '『邪毒の爪』' || card.name === '『約束された呪い』')) {
                const hasApocrypha = player.deck.passives.some(p => p.name === '『アポクリファ』' && !p.isDisabled);
                if (!hasApocrypha) {
                    alert(`【使用不可】「${card.name}」は『アポクリファ』を配置していない場合、使用できません。`);
                    return;
                }
            }
            if (card && (card.name === '『バーンアウト』' || card.name === '『ブラッドチェーン』')) {
                const hasStigma = player.deck.passives.some(p => p.name === '『スティグマ』' && !p.isDisabled);
                if (!hasStigma) {
                    alert(`【使用不可】「${card.name}」は『スティグマ』を配置していない場合、使用できません。`);
                    return;
                }
            }

            // 鈍重な鉄槌・コンボ不可カードの制限チェック
            const activeComboCards = currentCombo.filter(c => !c.isSetReaction);
            if (activeComboCards.some(c => c.name === '鈍重な鉄槌')) {
                alert('「鈍重な鉄槌」が既にコンボに含まれているため、これ以上このコンボに自身のカードを繋ぐことはできません。');
                return;
            }
            const existingNoCombo = activeComboCards.find(c => c.effect && c.effect.includes('コンボ不可'));
            if (existingNoCombo) {
                alert(`「${existingNoCombo.name}」はコンボ不可のため、他のカードを繋ぐことはできません。`);
                return;
            }
            if (card.effect && card.effect.includes('コンボ不可') && activeComboCards.length > 0) {
                alert(`「${card.name}」はコンボ不可のため、他のカードと組み合わせて使用できません。`);
                return;
            }
            
            // プレイ条件チェック
            if (card.name === '血の咆哮') {
                const voidCount = player.deck.void.length;
                const hasZeroStat = player.stats.body.currentVal === 0 || 
                                    player.stats.int.currentVal === 0 || 
                                    player.stats.men.currentVal === 0;
                if (voidCount < 2 && !hasZeroStat) {
                    alert('【血の咆哮】は廃棄札が2枚以上、もしくは能力値が0になっている場合のみ使用可能です。');
                    return;
                }
            }

            if (card.effect.includes('単独で使用することができない')) {
                if (currentCombo.length === 0) {
                    alert(`【${card.name}】は単独で使用することができません。ダメージを発生させるカードの次に出してください。`);
                    return;
                }
                const prevCard = currentCombo[currentCombo.length - 1];
                const isNoReactTmp = document.getElementById('chk-enemy-no-react')?.checked || false;
                const prevDmg = calculateDamageFromCards([prevCard], player, isNoReactTmp);
                if (prevDmg <= 0 && !prevCard.effect.includes('ダメージ')) {
                    alert(`【${card.name}】はダメージを発生させるカードの次にしか出せません。`);
                    return;
                }
            }
            

            // 召喚コストチェック
            if (card.category.includes('召喚') || card.effect.includes('召喚・攻') || card.effect.includes('召喚　攻') || card.effect.includes('召喚 攻')) {
                if (!canSummonCard(card, player)) {
                    return;
                }
            }
            if (selectedCardSource === 'psychometry') {
                player.deck.mountain.splice(selectedCardIndex, 1);
            } else {
                player.deck.hand.splice(selectedCardIndex, 1); 
            }
            player.deck.discard.push(card); 
            currentCombo.push(card);
            
            const displayCost = getDisplayCost(card, player);
            const hasAnki = player.deck.passives.some(p => p.name === '暗器使い' && !p.isDisabled);
            const isAction = card.category.includes('アクション');
            
            if (hasAnki && isAction) {
                card._isHiddenByAnki = true;
                logMsg(`${player.name} は、裏返しのカードを場に出した！`);
            } else {
                card._isHiddenByAnki = false;
                logMsg(`「${card.name}」（コスト:${displayCost} / 強度:${card.strength || 0}）を場に出した！`);
                if (displayCost < card.cost) {
                    logMsg(`<span style="color:#ffcc00; font-size:0.8rem;">※効果によりコストが軽減されています</span>`);
                }
            }
            
            // 汎用ドロー効果（山札からX枚引く）
            const drawMatch = card.effect.match(/山札から([0-9０-９]+)枚引く/);
            if (drawMatch) {
                const drawCount = parseInt(drawMatch[1].replace(/[０-９]/g, s => String.fromCharCode(s.charCodeAt(0) - 0xFEE0)));
                let drawnNames = [];
                for (let i = 0; i < drawCount; i++) {
                    if (player.deck.mountain.length > 0) {
                        const drawn = player.deck.mountain.shift();
                        player.deck.hand.push(drawn);
                        drawnNames.push(drawn.name);
                    }
                }
                if (drawnNames.length > 0) {
                    logMsg(`【${card.name}】の効果で山札から ${drawnNames.length}枚 引きました！<br><small>(${drawnNames.join(', ')})</small>`, 'important');
                } else {
                    logMsg(`【${card.name}】の効果：山札がありませんでした。`);
                }
            }
            
            // 魂の応援歌のログ出力
            if (card.name === '魂の応援歌') {
                logMsg(`【魂の応援歌】コンボ元のカードは、使用者の該当能力値以下のコストだった場合、即座に対象の手札に戻ります！（※味方は対象カードを手動で手札に戻してください）`, 'important');
            }
            // 英雄のファンファーレのログ出力
            if (card.name === '英雄のファンファーレ') {
                logMsg(`【英雄のファンファーレ】対象の味方1人のイニシアチブを＋3！<br>さらに、対象の味方はこのラウンドの回収フェイズ時、任意の能力値の回収枠が＋2されます。（※回収枠を超える場合は、捨札リストの『手札へ』ボタンで手動回収してください）<br><span style="color:#ffcc00; font-size:0.8rem;">※この効果はこのカードが捨札にある間持続します。手札や山札、廃棄札など、捨札以外に移動した時に効果は失われます。</span>`, 'important');
            }
            if (card.name === 'クイックリロード') {
                let remainingCost = 6;
                const showQuickReloadModal = () => {
                    const validCards = player.deck.discard.filter(c => c.effect.includes('弾丸') && c.cost <= remainingCost);
                    if (validCards.length === 0) {
                        if (remainingCost === 6) {
                            logMsg(`【クイックリロード】回収可能な「弾丸」カードが捨札にありませんでした。`);
                        } else {
                            logMsg(`【クイックリロード】回収を終了しました。（残りコスト枠: ${remainingCost}）`);
                        }
                        updateUI();
                        return;
                    }
                    window.dispatchEvent(new CustomEvent('requestRecoverCard', {
                        detail: {
                            title: `クイックリロード (残り枠: ${remainingCost})`,
                            desc: `回収する「弾丸」カードを選んでください。（右上の×で終了）`,
                            playerObj: player,
                            filterFunc: (c) => c.effect.includes('弾丸') && c.cost <= remainingCost,
                            onSelect: (selectedCard) => {
                                player.deck.hand.push(selectedCard);
                                remainingCost -= selectedCard.cost;
                                logMsg(`【クイックリロード】捨札から「${selectedCard.name}」を回収した！`);
                                if (remainingCost > 0) {
                                    setTimeout(showQuickReloadModal, 100);
                                } else {
                                    updateUI();
                                }
                            }
                        }
                    }));
                };
                showQuickReloadModal();
            }

            if (card.name === '癒しの雫') {
                let remainingCost = 6;
                const showIyashiModal = () => {
                    const validCards = player.deck.void.filter(c => c.cost <= remainingCost);
                    if (validCards.length === 0) {
                        if (remainingCost === 6) {
                            logMsg(`【癒しの雫】山札に戻せる廃棄札がありませんでした。`);
                        } else {
                            logMsg(`【癒しの雫】処理を終了しました。（残りコスト枠: ${remainingCost}）`);
                        }
                        updateUI();
                        return;
                    }
                    window.dispatchEvent(new CustomEvent('requestRecoverCard', {
                        detail: {
                            title: `癒しの雫 (残り枠: ${remainingCost})`,
                            desc: `山札に戻す廃棄札を選んでください。（右上の×で終了）`,
                            playerObj: player,
                            source: 'void',
                            filterFunc: (c) => c.cost <= remainingCost,
                            onSelect: (selectedCard) => {
                                player.deck.mountain.push(selectedCard); // 廃棄札から山札へ（シャッフル等する場合deck.cardsかmountainか。このアプリはそのまま一番下でOKならcardsに入れてshuffleするか。既存はどこに？）
                                // 既存の btnVoidView では player.deck.mountain.push(selectedCard) で戻している
                                logMsg(`【癒しの雫】廃棄札から「${selectedCard.name}」を山札に戻した！`);
                                remainingCost -= selectedCard.cost;
                                if (remainingCost > 0) {
                                    setTimeout(showIyashiModal, 100);
                                } else {
                                    updateUI();
                                }
                            }
                        }
                    }));
                };
                showIyashiModal();
            }

            if (card.name === '風読み' || card.effect.includes('イニシアチブフェイズに山札から1枚引き')) {
                if (player.deck.mountain.length > 0) {
                    const drawnCard = player.deck.mountain.shift();
                    window.dispatchEvent(new CustomEvent('requestKazeyomiSelection', {
                        detail: { drawnCard, playerObj: player }
                    }));
                } else {
                    logMsg(`【${card.name}】の効果：山札がありませんでした。`);
                }
            }
            
            els.modal.classList.add('hidden');
            updateUI();
        }
        } catch (e) { alert('btnUseCard Error: ' + e.message + '\n' + e.stack); console.error(e); }
    });

    els.btnComboClose.addEventListener('click', () => els.modal.classList.add('hidden'));
    
    if (els.btnComboUseEffect) {
        els.btnComboUseEffect.addEventListener('click', () => {
            if (selectedCardIndex !== null && currentCombo[selectedCardIndex]) {
                const card = currentCombo[selectedCardIndex];
                if (card.name === '影刃' || card.name === '破城撃') {
                    card._kagejinUsed = true;
                    logMsg(`【${card.name}】の効果発動！敵のリアクションを無効化した！（※カードは攻撃確定後に廃棄札に移動します）`, 'important');
                }
                els.modal.classList.add('hidden');
                updateUI();
            }
        });
    }

    if (els.btnSetCard) {
        els.btnSetCard.addEventListener('click', () => {
            if (selectedCardIndex !== null) {
                const card = player.deck.hand[selectedCardIndex];
                
                if (card.category.includes('召喚') || card.effect.includes('召喚・攻') || card.effect.includes('召喚　攻') || card.effect.includes('召喚 攻')) {
                    if (!canSummonCard(card, player)) return;
                }

                const setCards = currentCombo.filter(c => c.isSetReaction);
                if (setCards.length >= 1) {
                    alert('「闘禅一致」の効果でセットできるのは1枚までです。');
                    return;
                }
                
                player.deck.hand.splice(selectedCardIndex, 1);
                player.deck.discard.push(card);
                
                const clonedCard = { ...card };
                clonedCard.isSetReaction = true;
                currentCombo.push(clonedCard);
                
                logMsg(`「${card.name}」を闘禅一致の効果でリアクションとして配置しました。`);
                
                els.modal.classList.add('hidden');
                updateUI();
            }
        });
    }
    
    els.btnComboReturn.addEventListener('click', () => {
        if (selectedCardIndex !== null) {
            const card = currentCombo[selectedCardIndex];
            currentCombo.splice(selectedCardIndex, 1);
            delete card.isSetReaction;
            
            if (card._fromDiscard) {
                // 捨札から出していた場合は、手札ではなく捨札に戻る（すでにdiscard配列にはある）
                delete card._fromDiscard;
                logMsg(`「${card.name}」を捨札に戻しました。`);
            } else {
                // 通常はdiscardから削除してhandに戻す
                const discardIdx = player.deck.discard.lastIndexOf(card);
                if (discardIdx > -1) {
                    player.deck.discard.splice(discardIdx, 1);
                }
                player.deck.hand.push(card);
                logMsg(`「${card.name}」を手札に戻しました。`);
            }
            
            els.modal.classList.add('hidden');
            updateUI();
        }
    });

    els.btnComboLeft.addEventListener('click', () => {
        if (selectedCardIndex !== null && selectedCardIndex > 0) {
            const temp = currentCombo[selectedCardIndex - 1];
            currentCombo[selectedCardIndex - 1] = currentCombo[selectedCardIndex];
            currentCombo[selectedCardIndex] = temp;
            openCardModal(currentCombo[selectedCardIndex - 1], selectedCardIndex - 1, false, true);
            updateUI();
        }
    });

    els.btnComboRight.addEventListener('click', () => {
        if (selectedCardIndex !== null && selectedCardIndex < currentCombo.length - 1) {
            const temp = currentCombo[selectedCardIndex + 1];
            currentCombo[selectedCardIndex + 1] = currentCombo[selectedCardIndex];
            currentCombo[selectedCardIndex] = temp;
            openCardModal(currentCombo[selectedCardIndex + 1], selectedCardIndex + 1, false, true);
            updateUI();
        }
    });

    // --- 風読みの処理 ---
    let kazeyomiPendingCard = null;
    window.addEventListener('requestKazeyomiSelection', (e) => {
        const { drawnCard } = e.detail;
        kazeyomiPendingCard = drawnCard;
        
        const modal = document.getElementById('kazeyomi-modal');
        const display = document.getElementById('kazeyomi-card-display');
        
        display.innerHTML = `<strong>${drawnCard.name}</strong><br><small>${drawnCard.category}</small><br>コスト: ${drawnCard.cost} / 強度: ${drawnCard.power}<br><span style="font-size:0.8rem; color:#aaa;">${drawnCard.effect}</span>`;
        modal.classList.remove('hidden');
    });

    document.getElementById('btn-kazeyomi-hand')?.addEventListener('click', () => {
        if (kazeyomiPendingCard) {
            player.deck.hand.push(kazeyomiPendingCard);
            logMsg(`【風読み】引いたカード「${kazeyomiPendingCard.name}」を手札に加えました。`);
            kazeyomiPendingCard = null;
        }
        document.getElementById('kazeyomi-modal').classList.add('hidden');
        updateUI();
    });

    document.getElementById('btn-kazeyomi-discard')?.addEventListener('click', () => {
        if (kazeyomiPendingCard) {
            player.deck.discard.push(kazeyomiPendingCard);
            const bonus = kazeyomiPendingCard.cost;
            player.initiativeModifier = (player.initiativeModifier || 0) + bonus;
            logMsg(`【風読み】引いたカード「${kazeyomiPendingCard.name}」を捨札にしました。イニシアチブ＋${bonus}！`, 'important');
            kazeyomiPendingCard = null;
        }
        document.getElementById('kazeyomi-modal').classList.add('hidden');
        updateUI();
    });


    // --- 能力値回復イベント ---
    window.addEventListener('requestStatHeal', (e) => {
        const { amount, desc, onComplete, playerObj } = e.detail;
        const modal = document.getElementById('heal-stat-modal');
        document.getElementById('heal-stat-desc').innerText = desc || `回復する能力値を1つ選んでください。（各${amount}点回復します）`;

        const updateBtn = (statId, statObj) => {
            document.getElementById(`heal-curr-${statId}`).innerText = statObj.currentVal;
            document.getElementById(`heal-max-${statId}`).innerText = statObj.maxVal;
            const btn = document.getElementById(`btn-heal-${statId}`);
            if (statObj.currentVal >= statObj.maxVal) {
                btn.disabled = true;
                btn.style.opacity = '0.5';
            } else {
                btn.disabled = false;
                btn.style.opacity = '1';
            }
            // 既存のリスナーを削除して新しく登録（簡易的にクローンする）
            const newBtn = btn.cloneNode(true);
            btn.parentNode.replaceChild(newBtn, btn);
            newBtn.addEventListener('click', () => {
                statObj.currentVal = Math.min(statObj.maxVal, statObj.currentVal + amount);
                logMsg(`【回復】${statId === 'body' ? '肉体' : statId === 'int' ? '知性' : '精神'}のダメージを ${amount} 点回復しました。`);
                modal.classList.add('hidden');
                updateUI();
                if (onComplete) onComplete();
            });
        };

        updateBtn('body', playerObj.stats.body);
        updateBtn('int', playerObj.stats.int);
        updateBtn('men', playerObj.stats.men);

        document.getElementById('btn-close-heal-stat').onclick = () => {
            modal.classList.add('hidden');
        };

        modal.classList.remove('hidden');
    });

    // --- 汎用回収イベント（捨札/廃棄札/手札選択） ---
    let currentRecoverOnSkip = null;
    window.addEventListener('requestRecoverCard', (e) => {
        const { filterFunc, title, desc, onSelect, onSkip, playerObj, source } = e.detail;
        currentRecoverOnSkip = onSkip || null;
        let sourceArray;
        if (source === 'void') sourceArray = playerObj.deck.void;
        else if (source === 'hand') sourceArray = playerObj.deck.hand;
        else if (source === 'mountain') sourceArray = playerObj.deck.mountain;
        else if (source === 'all') sourceArray = cardPool;
        else if (source === 'void_or_discard') sourceArray = [...playerObj.deck.void, ...playerObj.deck.discard];
        else if (source === 'hand_or_discard') sourceArray = [...playerObj.deck.hand, ...playerObj.deck.discard];
        else if (source === 'hand_or_mountain') sourceArray = [...playerObj.deck.hand, ...playerObj.deck.mountain];
        else sourceArray = playerObj.deck.discard;

        const validCards = sourceArray.filter(filterFunc);
        
        const modal = document.getElementById('select-discard-modal');
        const listDiv = document.getElementById('select-discard-list');
        document.getElementById('select-discard-title').innerText = title || "カードを選択";
        document.getElementById('select-discard-desc').innerText = desc || "カードを1枚選んでください。";
        
        listDiv.innerHTML = '';
        if (validCards.length === 0) {
            listDiv.innerHTML = '<p style="color:#aaa;">対象のカードがありません。</p>';
        } else {
            validCards.forEach(card => {
                const item = document.createElement('div');
                item.className = 'discard-item';
                const dCost = getDisplayCost(card, playerObj, true);
                let costDisplay = `コスト: ${card.cost}`;
                if (dCost < card.cost) {
                    costDisplay = `コスト: <span style="text-decoration: line-through;">${card.cost}</span> <span style="color:#ffcc00;">${dCost}</span> <span style="color:#ffcc00; font-size:0.7rem;">(軽減適用)</span>`;
                }

                item.innerHTML = `
                    <div><strong>${card.name}</strong><br><small style="color:#aaa;">${card.category}</small></div>
                    <div style="text-align:right;">
                        <div>${costDisplay}</div>
                        <button class="btn btn-primary" style="font-size:0.7rem; padding:2px 5px; margin-top:5px; width:100%;">選択</button>
                    </div>
                `;
                item.addEventListener('click', () => {
                    if (source === 'void_or_discard') {
                        const vIdx = playerObj.deck.void.lastIndexOf(card);
                        if (vIdx > -1) {
                            playerObj.deck.void.splice(vIdx, 1);
                        } else {
                            const dIdx = playerObj.deck.discard.lastIndexOf(card);
                            if (dIdx > -1) playerObj.deck.discard.splice(dIdx, 1);
                        }
                    } else if (source === 'hand_or_discard') {
                        const hIdx = playerObj.deck.hand.lastIndexOf(card);
                        if (hIdx > -1) {
                            playerObj.deck.hand.splice(hIdx, 1);
                        } else {
                            const dIdx = playerObj.deck.discard.lastIndexOf(card);
                            if (dIdx > -1) playerObj.deck.discard.splice(dIdx, 1);
                        }
                    } else if (source === 'hand_or_mountain') {
                        const hIdx = playerObj.deck.hand.lastIndexOf(card);
                        if (hIdx > -1) {
                            playerObj.deck.hand.splice(hIdx, 1);
                        } else {
                            const mIdx = playerObj.deck.mountain.lastIndexOf(card);
                            if (mIdx > -1) playerObj.deck.mountain.splice(mIdx, 1);
                        }
                    } else {
                        const idx = sourceArray.lastIndexOf(card);
                        if (idx > -1 && sourceArray !== cardPool) {
                            sourceArray.splice(idx, 1);
                        }
                    }
                    modal.classList.add('hidden');
                    currentRecoverOnSkip = null;
                    if (onSelect) onSelect(card);
                    updateUI();
                });
                listDiv.appendChild(item);
            });
        }
        modal.classList.remove('hidden');
    });

    document.getElementById('btn-close-select-discard')?.addEventListener('click', () => {
        document.getElementById('select-discard-modal').classList.add('hidden');
        if (currentRecoverOnSkip) {
            const skipCb = currentRecoverOnSkip;
            currentRecoverOnSkip = null;
            skipCb();
        }
    });
}


function handleSummonVoided(player, voidedCard) {
    const hasScrapRecycle = player.deck.passives.some(p => p.name === 'スクラップリサイクル' && !p.isDisabled);
    if (hasScrapRecycle) {
        player._scrapRecycleCount = (player._scrapRecycleCount || 0) + 1;
        const totalReduce = player._scrapRecycleCount * 2;
        logMsg(`【スクラップリサイクル】の効果発動！召喚ユニットが廃棄札に移動したため、以降受けるダメージをさらに2点軽減する！（現在の累積軽減量: 計${totalReduce}点）`, 'important');
    }
    
    const hasDistractOrder = player.deck.passives.some(p => p.name === 'ディストラクトオーダー' && !p.isDisabled);
    if (hasDistractOrder) {
        const dmg = 7 + (voidedCard ? voidedCard.cost : 0);
        enemyHp -= dmg;
        if (typeof showDamagePopup === 'function') {
            showDamagePopup(dmg);
        }
        logMsg(`【ディストラクトオーダー】の効果発動！召喚ユニットが廃棄札に移動したため、対象に <span class="damage">${dmg}</span> 点のダメージを与えた！（基礎7＋コスト${voidedCard ? voidedCard.cost : 0}）`, 'important');
    }
}
function updateUI() {
    els.statBody.innerText = `${player.stats.body.currentVal}/${player.stats.body.maxVal}`;
    els.statInt.innerText = `${player.stats.int.currentVal}/${player.stats.int.maxVal}`;
    els.statMen.innerText = `${player.stats.men.currentVal}/${player.stats.men.maxVal}`;
    els.statInit.innerText = player.initiative;
    
    els.passiveArea.innerHTML = '';
    if (player.deck.passives.length > 0) {
        player.deck.passives.forEach((card, originalIdx) => {
            const pDiv = document.createElement('div');
            pDiv.className = 'passive-card';
            if (card.isDisabled) pDiv.classList.add('disabled-passive');
            
            pDiv.innerHTML = `
                <div class="passive-header" style="display:flex; justify-content:space-between; align-items:center;">
                    <div class="passive-name" style="cursor:pointer;">
                        <strong>${card.name}</strong> ${card.isDisabled ? '<span style="color:#ff5252; font-size:0.7rem;">[無効]</span>' : `(強度+${card.strength || 0})`}
                    </div>
                    <label style="font-size:0.7rem; color:#aaa; margin-left:10px;" onclick="event.stopPropagation();">
                        <input type="checkbox" class="passive-disable-chk" ${card.isDisabled ? 'checked' : ''}> 裏返し
                    </label>
                </div>
            `;
            
            pDiv.querySelector('.passive-name').addEventListener('click', () => {
                openCardModal(card, originalIdx, true); // isPassive = true
            });
            
            pDiv.querySelector('.passive-disable-chk').addEventListener('change', (e) => {
                card.isDisabled = e.target.checked;
                updateUI();
            });
            
            els.passiveArea.appendChild(pDiv);
        });
    } else {
        els.passiveArea.innerHTML = '<span style="color:#555; font-size:0.75rem;">なし</span>';
    }
    
    // 召喚エリアの描画
    els.summonArea.innerHTML = '';
    if (player.deck.summons.length > 0) {
        const honnouBuff = player.deck.discard.filter(c => c.name === '本能の覚醒').length * 2;
        const jusoBuff = player.deck.passives.filter(c => c.name === '獣操棍' && !c.isDisabled).length * 1;
        player.deck.summons.forEach((s, idx) => {
            let atk = "?", def = "?";
            const match = s.card.effect.match(/攻(\d+)\s*[／/]\s*(?:防)?(\d+)/);
            if (match) {
                let atkVal = parseInt(match[1], 10);
                let defVal = parseInt(match[2], 10);
                if (s.elementalerBuff) {
                    atkVal += 2 * s.elementalerBuff;
                    defVal += 2 * s.elementalerBuff;
                }
                atkVal += honnouBuff + jusoBuff;
                defVal += honnouBuff + jusoBuff;
                
                // スプリガンの独自処理（パッシブ強度の合計値を攻防に加算）
                if (s.card.name === 'スプリガン') {
                    const passiveStrSum = player.deck.passives.reduce((sum, p) => sum + (p.isDisabled ? 0 : (p.strength || 0)), 0);
                    atkVal += passiveStrSum;
                    defVal += passiveStrSum;
                }
                
                atk = atkVal;
                def = defVal;
            }
            
            let durability = s.card.cost;
            const hasBeastTamer = player.deck.passives.some(p => p.name === '魔獣使い' && !p.isDisabled);
            if (hasBeastTamer) {
                durability += 2;
            }
            
            const sDiv = document.createElement('div');
            sDiv.className = 'summon-card';
            sDiv.innerHTML = `
                <div class="summon-card-header" style="cursor: pointer;">
                    <span class="summon-card-name">${s.isFamiliar ? '<span style="color:#bb86fc; font-size:0.7rem;">[ファミリア]</span> ' : ''}${s.isApocrypha ? '<span style="color:#00e5ff; font-size:0.7rem;">[アポクリファ]</span> ' : ''}${s.card.name}</span>
                    <span class="summon-card-stats">攻${atk}/防${def} (耐久${durability})</span>
                </div>
                <div class="summon-controls">
                    <button class="summon-btn btn-atk ${s.stance === 'attack' || s.stance === 'both' ? 'active-attack' : ''}">攻撃</button>
                    <button class="summon-btn btn-def ${s.stance === 'defend' || s.stance === 'both' ? 'active-defend' : ''}">防御</button>
                    <button class="summon-btn summon-btn-dismiss">廃棄</button>
                </div>
            `;
            
            sDiv.querySelector('.summon-card-header').addEventListener('click', () => {
                openCardModal(s.card, -1, true, false, false, idx); // 配置済み召喚ユニットとして開く
            });
            
            sDiv.querySelector('.btn-atk').addEventListener('click', () => {
                if (s.card.name === '災厄の群魔') {
                    const useSpecial = confirm("【災厄の群魔】の行動を選択してください。\n\n「OK」：特殊効果を使用する\n（任意の対象全ての山札1枚を捨札へ。このラウンドは攻撃スタンスになりません）\n\n「キャンセル」：通常通り「攻撃スタンス（攻5）」にする");
                    if (useSpecial) {
                        logMsg(`【災厄の群魔の特殊効果】任意の対象全ての山札1枚を捨札に移動する！<br><span style="color:#ff5252; font-size:0.8rem;">（※この効果を使用したラウンドは、ユニットとしての攻撃・防御は行えない）</span>`, 'important');
                        s.stance = null; 
                        updateUI();
                        return;
                    }
                }

                                if ((s.card.effect.includes('攻撃行動を行わない') || s.card.name === 'セントリードローン')) {
                    alert('このユニットは攻撃行動を行いません。');
                    return;
                }
                
                if (s.card.isChimera || s.card.effect.includes('このユニットは1ターンの間に攻撃と防御を1回ずつ行うことができる') || s.card.effect.includes('このユニットは攻撃と防御を1回ずつ行うことができる')) {

                    if (s.stance === 'defend' || s.stance === 'both') s.stance = 'both';
                    else s.stance = 'both';
                } else {
                    s.stance = 'attack';
                }
                
                if (s.card.name === 'ベヒーモス') {
                    logMsg(`【ベヒーモスの攻撃】任意の対象全員に対して、それぞれ「3点」のダメージ！`, 'damage');
                }
                
                if (s.card.name === 'シャドウストーカー') {
                    logMsg(`【シャドウストーカーの攻撃】相手の手札を全て公開させ、その中から1枚を指定して捨札に移動させる！<br><span style="color:#aaa; font-size:0.8rem;">（※対象以外が代わりに受けることはできない）</span>`, 'damage');
                    player.deck.summons.splice(idx, 1);
                    player.deck.void.push(s.card); handleSummonVoided(player, s.card);
                    logMsg(`「シャドウストーカー」は攻撃使用後、自身の効果によって廃棄札に移動した。`, 'important');
                    updateUI();
                    return;
                }
                
                if (s.card.name === 'ブラッドピット・バット') {
                    logMsg(`【ブラッドピット・バットの攻撃】攻撃でダメージを与えた時、対象の任意の手札を捨札へ送る。その後、自身の山札から1枚ドローする。`, 'damage');
                }
                
                if (s.card.name === 'エアロタロン') {
                    logMsg(`【エアロタロンの効果】任意の一体のイニシアチブを「-2」する！`, 'important');
                }
                
                if (s.card.name === 'ヴェノムラプター') {
                    logMsg(`【ヴェノムラプターの攻撃】このユニットの攻撃がダメージを与えた時、対象は任意の手札1枚を捨札に移動する。`, 'damage');
                }
                
                if (s.card.name === 'ヴァイパーヴァイン') {
                    logMsg(`【ヴァイパーヴァインの攻撃】ダメージを与えた時、対象のコスト3以下の捨札1枚を廃棄札に移動させる！`, 'damage');
                }
                
                if (s.card.name === '熱砂の魔神') {
                    logMsg(`【熱砂の魔神の攻撃】ダメージを与えた時、対象のコスト3以下の捨札1枚を廃棄札に移動させる！`, 'damage');
                }
                
                if (s.card.name === 'マインドブレイク・フラウ') {
                    logMsg(`【マインドブレイク・フラウの宣言】このユニットが場に存在する限り、相手陣営は回収タイミングの合計ポイントが-1される！`, 'important');
                }
                
                if (s.card.name === 'フリップサイド・ヒュドラ') {
                    logMsg(`【フリップサイド・ヒュドラの攻撃】①『多頭の暴虐』：任意の対象全員に4点のダメージ！`, 'damage');
                }
                
                if (s.card.name === '泥瘴の悪鬼') {
                    logMsg(`【泥瘴の悪鬼の攻撃】任意の対象全ての回収ポイントを-1する！`, 'damage');
                }
                
                if (s.card.name === '呪縛の悪霊') {
                    logMsg(`【呪縛の悪霊の効果】任意の対象1体はコスト2以下のカードを使用できない！<br><span style="color:#aaa; font-size:0.8rem;">（※この効果は、このユニットが場から廃棄札に送られるまで持続する）</span>`, 'important');
                }
                
                if (s.card.name === '砂の呪骸') {
                    logMsg(`【砂の呪骸の効果】任意の対象1体のイニシアチブを「-2」する！`, 'important');
                }
                
                if (s.card.name === '深淵の触魔') {
                    logMsg(`【深淵の触魔の効果】対象の任意の手札1枚を指定し、その戦闘中使用不可（ロック）にする！<br><span style="color:#aaa; font-size:0.8rem;">（※対象となったプレイヤーは、指定された手札をこの戦闘中使わないようにしてください）</span>`, 'important');
                }
                
                if (s.card.name === '浸食の骸樹') {
                    logMsg(`【浸食の骸樹の効果】任意の捨札1枚を廃棄札に移動させる！その後、自身の山札から1枚ドローした！`, 'important');
                    player.deck.draw(1);
                }
                
                if (s.card.name === '泥濘の人形') {
                    logMsg(`【泥濘の人形の効果】任意の対象全ては、そのターンの「コンボ」を最大2枚までに制限される！<br><span style="color:#aaa; font-size:0.8rem;">（※対象となったプレイヤーは、このラウンドのコンボ枚数を自己管理してください）</span>`, 'important');
                }
                
                if (s.card.name === '狂雷の凶鳥') {
                    logMsg(`【狂雷の凶鳥の攻撃】このユニットのダメージはリアクションすることができない！`, 'damage');
                }
                
                if (s.card.name === 'テクトニックライノ') {
                    logMsg(`【テクトニックライノの効果】任意の全ての対象は、手札からコスト3以下のカード1枚を選び捨札に移動する！`, 'damage');
                }
                
                if (s.card.name === 'ファントムレオ') {
                    logMsg(`【ファントムレオの攻撃】この攻撃はリアクション不可！`, 'damage');
                }
                
                if (s.card.name === 'フォレストコング') {
                    logMsg(`【フォレストコングの攻撃】任意のカードを指定して攻撃する！（身代わり無視／狙い撃ち）`, 'damage');
                }
                
                if (s.card.name === 'ミストストーカー') {
                    logMsg(`【ミストストーカーの攻撃】この攻撃に対し、対象は「肉体」カテゴリーのリアクションを使用することができない！`, 'damage');
                }
                
                updateUI();
            });
            sDiv.querySelector('.btn-def').addEventListener('click', () => {
                
                if (s.card.isChimera || s.card.effect.includes('このユニットは1ターンの間に攻撃と防御を1回ずつ行うことができる') || s.card.effect.includes('このユニットは攻撃と防御を1回ずつ行うことができる')) {

                    if (s.stance === 'attack' || s.stance === 'both') s.stance = 'both';
                    else s.stance = 'both';
                } else {
                    s.stance = 'defend';
                }
                
                if (s.card.name === 'ガイアグリズリー') {
                    logMsg(`【ガイアグリズリーの防御】コスト1のカードを無効化する！`, 'important');
                }
                
                if (s.card.name === 'ガイアギガース') {
                    logMsg(`【ガイアギガースの防御】そのラウンドの「精神」または「知性」カテゴリーの効果を1枚無効化する！`, 'important');
                }
                
                if (s.card.name === '呪縛の悪霊') {
                    logMsg(`【呪縛の悪霊の効果】任意の対象1体はコスト2以下のカードを使用できない！<br><span style="color:#aaa; font-size:0.8rem;">（※この効果は、このユニットが場から廃棄札に送られるまで持続する）</span>`, 'important');
                }
                
                if (s.card.name === '砂の呪骸') {
                    logMsg(`【砂の呪骸の効果】任意の対象1体のイニシアチブを「-2」する！`, 'important');
                }
                
                if (s.card.name === '深淵の触魔') {
                    logMsg(`【深淵の触魔の効果】対象の任意の手札1枚を指定し、その戦闘中使用不可（ロック）にする！<br><span style="color:#aaa; font-size:0.8rem;">（※対象となったプレイヤーは、指定された手札をこの戦闘中使わないようにしてください）</span>`, 'important');
                }
                
                if (s.card.name === '浸食の骸樹') {
                    logMsg(`【浸食の骸樹の効果】任意の捨札1枚を廃棄札に移動させる！その後、自身の山札から1枚ドローした！`, 'important');
                    player.deck.draw(1);
                }
                
                if (s.card.name === '泥濘の人形') {
                    logMsg(`【泥濘の人形の効果】任意の対象全ては、そのターンの「コンボ」を最大2枚までに制限される！<br><span style="color:#aaa; font-size:0.8rem;">（※対象となったプレイヤーは、このラウンドのコンボ枚数を自己管理してください）</span>`, 'important');
                }
                
                updateUI();
            });
            sDiv.querySelector('.summon-btn-dismiss').addEventListener('click', () => {
                if (confirm(`${s.card.name} を廃棄札へ移動してよろしいですか？\n（※「廃棄札に移動することで〜」等の効果を発動する場合に使用します）`)) {
                    player.deck.summons.splice(idx, 1);
                    if (s.card.isChimera && s.card.originalCards) {
                        // 合成獣の場合、素材カードを全て廃棄札へ
                        s.card.originalCards.forEach(c => player.deck.void.push(c)); handleSummonVoided(player, s.card);
                        logMsg(`合成獣「${s.card.name}」を解体！<br><span style="color:#00ffff; font-weight:bold;">合成素材となっていた全てのカードが廃棄札に移動した！</span>`, 'important');
                    } else if (s.card.name === 'シルフ') {
                        player.deck.hand.push(s.card);
                        logMsg(`「${s.card.name}」は破壊され、手札に戻った！`);
                    } else {
                        player.deck.void.push(s.card); handleSummonVoided(player, s.card);
                        let effectText = s.card.effect;
                        if (s.card.name === 'スプリガン') {
                            effectText = `<span style="color:#ffcc00; font-weight:bold;">※現在の「攻」の数値： ${atk} </span><br>` + effectText;
                        }
                        if (s.card.name === 'ベヒーモス') {
                            effectText = `<span style="color:#ffcc00; font-weight:bold;">※任意の対象全員に対して、それぞれ「6点」のダメージ！</span><br>` + effectText;
                        }
                        if (s.card.name === 'フロストシェル') {
                            effectText = `<span style="color:#00ffff; font-weight:bold;">※このラウンド中、自身または味方が受ける「知性」カテゴリーのダメージをすべて「0」にする！</span><br>` + effectText;
                        }
                        logMsg(`召喚ユニット「${s.card.name}」を廃棄札へ移動しました！<br><span style="color:#aaa; font-size:0.8rem;">【効果】${effectText}</span>`, 'important');
                    }
                    updateUI();
                }
            });
            
            els.summonArea.appendChild(sDiv);
        });
    } else {
        els.summonArea.innerHTML = '<span style="color:#555; font-size:0.75rem;">なし</span>';
    }

    // コンボエリアの描画
    const comboArea = document.getElementById('combo-area');
    comboArea.innerHTML = '';
    if (currentCombo.length > 0) {
        currentCombo.forEach((card, comboIdx) => {
            const cDiv = document.createElement('div');
            cDiv.className = 'passive-card';
            if (card._isHiddenByAnki) {
                cDiv.style.borderColor = '#888';
                cDiv.style.color = '#888';
                cDiv.innerHTML = `<strong>裏返しのカード</strong><br><small>コスト?</small>`;
            } else if (card.isSetReaction) {
                cDiv.style.borderColor = '#ffcc00';
                cDiv.innerHTML = `<strong><span style="color:#ffcc00;">[セット]</span> ${card.name}</strong><br><small>コスト${card.cost}</small>`;
            } else {
                cDiv.style.borderColor = '#ff5252';
                cDiv.innerHTML = `<strong>${card.name}</strong><br><small>コスト${card.cost}</small>`;
            }
            cDiv.addEventListener('click', () => {
                openCardModal(card, comboIdx, false, true); // isCombo=true
            });
            comboArea.appendChild(cDiv);
        });
    } else {
        comboArea.innerHTML = '<span style="color:#555; font-size:0.75rem;">まだカードが出されていません</span>';
    }

    if (els.maxHandSizeDisplay) els.maxHandSizeDisplay.innerText = player.maxHandSize;
    els.deckCount.innerText = player.deck.mountain.length;
    els.discardCount.innerText = player.deck.discard.length;
    els.voidCount.innerText = player.deck.void.length;
    
    els.enemyHp.innerText = Math.max(0, enemyHp);
    
    els.handContainer.innerHTML = '';
    player.deck.hand.forEach((card, index) => {
        const cardDiv = document.createElement('div');
        cardDiv.className = 'card';
        const dCost = getDisplayCost(card, player);
        const costColor = dCost < card.cost ? '#ffcc00' : 'inherit';
        cardDiv.innerHTML = `
            <div class="card-name">${card.name}</div>
            <div class="card-cat">${card.category}</div>
            <div class="card-stats"><span>C:<span style="color:${costColor}">${dCost}</span></span><span>S:+${card.strength}</span></div>
            <div class="card-effect">${card.effect}</div>
        `;
        cardDiv.addEventListener('click', () => openCardModal(card, index));
        cardDiv.style.zIndex = index;
        els.handContainer.appendChild(cardDiv);
    });
    
    // ---------------------------------
    // サイコメトリーの描画
    // ---------------------------------
    const hasPsychometry = player.deck.passives.some(p => p.name === 'サイコメトリー' && !p.isDisabled);
    if (els.psychometryArea && els.psychometryContainer) {
        if (hasPsychometry && player.deck.mountain.length > 0) {
            els.psychometryArea.classList.remove('hidden');
            els.psychometryContainer.innerHTML = '';
            
            const maxView = Math.min(3, player.deck.mountain.length);
            for (let i = 0; i < maxView; i++) {
                const card = player.deck.mountain[i];
                const cardDiv = document.createElement('div');
                cardDiv.className = 'card';
                cardDiv.style.transform = 'scale(0.9)'; // 少し小さめに
                cardDiv.style.transformOrigin = 'top left';
                const dCost = getDisplayCost(card, player);
                const costColor = dCost < card.cost ? '#ffcc00' : 'inherit';
                cardDiv.innerHTML = `
                    <div class="card-name">${card.name}</div>
                    <div class="card-cat">${card.category}</div>
                    <div class="card-stats"><span>C:<span style="color:${costColor}">${dCost}</span></span><span>S:+${card.strength}</span></div>
                    <div class="card-effect">${card.effect}</div>
                `;
                cardDiv.addEventListener('click', () => openCardModal(card, i, false, false, true));
                els.psychometryContainer.appendChild(cardDiv);
            }
        } else {
            els.psychometryArea.classList.add('hidden');
            els.psychometryContainer.innerHTML = '';
        }
    }

    // 戦闘不能の判定（山札、手札、コンボエリアがすべて空で、捨札もなく、攻撃可能な召喚もない場合）
    const hasAttackingSummons = player.deck.summons.some(s => s.stance === 'attack' || s.stance === 'both');
    const hasDiscardCards = player.deck.discard.length > 0;
    
    if (player.deck.mountain.length === 0 && player.deck.hand.length === 0 && currentCombo.length === 0 && !hasAttackingSummons && !hasDiscardCards) {
        if (!player.isDead) {
            logMsg('【戦闘不能】山札・手札・捨札がすべてなくなり、攻撃可能なユニットもいません。これ以上行動できません。', 'damage');
            player.isDead = true;
        }
        els.btnDraw.disabled = true;
        els.btnAttack.disabled = true;
        els.btnReact.disabled = true;
        els.btnRefresh.disabled = true;
        els.btnDiscardView.disabled = true;
        els.btnDraw.style.opacity = '0.5';
        els.btnAttack.style.opacity = '0.5';
        els.btnReact.style.opacity = '0.5';
        els.btnRefresh.style.opacity = '0.5';
        els.btnDiscardView.style.opacity = '0.5';
    } else {
        player.isDead = false;
        els.btnDraw.disabled = false;
        els.btnAttack.disabled = false;
        els.btnReact.disabled = false;
        els.btnRefresh.disabled = false;
        els.btnDiscardView.disabled = false;
        els.btnDraw.style.opacity = '1';
        els.btnAttack.style.opacity = '1';
        els.btnReact.style.opacity = '1';
        els.btnRefresh.style.opacity = '1';
        els.btnDiscardView.style.opacity = '1';
    }

    // デバフ（持続効果）アラートの描画
    const debuffArea = document.getElementById('debuff-alert-area');
    if (debuffArea) {
        debuffArea.innerHTML = '';
        const hasIceBolt = player.deck.discard.some(c => c.name === 'アイスボルト');
        if (hasIceBolt) {
            debuffArea.innerHTML += `
                <div style="background-color: rgba(50, 100, 255, 0.2); border-left: 4px solid #4da6ff; padding: 5px; font-size: 0.8rem; color: #b3d9ff; border-radius: 3px;">
                    <strong>❄️ アイスボルト効果発動中！</strong><br>
                    対象の回収時のコストが全て＋1されています。
                </div>
            `;
        }
        
        const hasHyosetsu = player.deck.discard.some(c => c.name === '氷雪魔弾');
        if (hasHyosetsu) {
            const hasMadanjushi = player.deck.passives.some(p => p.name === '魔弾銃士' && !p.isDisabled);
            const str = hasMadanjushi ? 4 : 3;
            debuffArea.innerHTML += `
                <div style="background-color: rgba(50, 150, 255, 0.2); border-left: 4px solid #66b3ff; padding: 5px; font-size: 0.8rem; color: #cce6ff; border-radius: 3px;">
                    <strong>❄️ 氷雪魔弾効果発動中！</strong><br>
                    対象が <b>コスト${str} 以下</b> のカードを回収する際、コストが＋1されます。
                </div>
            `;
        }

        const hasRaigeki = player.deck.discard.some(c => c.name === '雷撃魔弾');
        if (hasRaigeki) {
            debuffArea.innerHTML += `
                <div style="background-color: rgba(255, 215, 0, 0.18); border-left: 4px solid #ffd54f; padding: 5px; font-size: 0.8rem; color: #fff3cd; border-radius: 3px; margin-top: 5px;">
                    <strong>⚡ 雷撃魔弾効果発動中！</strong><br>
                    ダメージを与えた対象のイニシアチブが <b>-2</b> されています。
                </div>
            `;
        }

        if (player.deck.discard.some(c => c.name === '『邪毒の爪』')) {
            debuffArea.innerHTML += `
                <div style="background-color: rgba(156, 39, 176, 0.22); border-left: 4px solid #ce93d8; padding: 5px; font-size: 0.8rem; color: #f3e5f5; border-radius: 3px; margin-top: 5px;">
                    <strong>☠️ 『邪毒の爪』発動中！</strong><br>
                    奇数/偶数条件に合致すれば、対象の行動終了時に任意の手札1枚を捨札へ移動します。
                </div>
            `;
        }
        if (player.deck.discard.some(c => c.name === '『戒めの鎖』')) {
            debuffArea.innerHTML += `
                <div style="background-color: rgba(120, 144, 156, 0.25); border-left: 4px solid #b0bec5; padding: 5px; font-size: 0.8rem; color: #eceff1; border-radius: 3px; margin-top: 5px;">
                    <strong>⛓️ 『戒めの鎖』発動中！</strong><br>
                    対象のコスト3以下のカードを使用不可にしています。
                </div>
            `;
        }
        if (player.deck.discard.some(c => c.name === '『ブラッドチェーン』')) {
            debuffArea.innerHTML += `
                <div style="background-color: rgba(229, 57, 53, 0.22); border-left: 4px solid #ef5350; padding: 5px; font-size: 0.8rem; color: #ffcdd2; border-radius: 3px; margin-top: 5px;">
                    <strong>🩸 『ブラッドチェーン』発動中！</strong><br>
                    対象の回収コスト＋1 ／ 自身の全能力値＋1。
                </div>
            `;
        }
        const chokyokaDiscardCount = player.deck.discard.filter(c => c.name === '『超強化』').length;
        if (chokyokaDiscardCount > 0 && player.deck.passives.some(p => p.name === '『スティグマ』' && !p.isDisabled)) {
            debuffArea.innerHTML += `
                <div style="background-color: rgba(255, 152, 0, 0.22); border-left: 4px solid #ffb74d; padding: 5px; font-size: 0.8rem; color: #ffe0b2; border-radius: 3px; margin-top: 5px;">
                    <strong>🔥 『超強化』発動中！</strong><br>
                    ダメージ ＋${chokyokaDiscardCount * 5} ／ ダメージ軽減 ＋${chokyokaDiscardCount * 5} が自動適用されています。
                </div>
            `;
        }
        
        const fukatsuCount = player.deck.discard.filter(c => c.name === '賦活の秘薬').length;
        if (fukatsuCount > 0) {
            debuffArea.innerHTML += `
                <div style="background-color: rgba(50, 200, 100, 0.2); border-left: 4px solid #4dff88; padding: 5px; font-size: 0.8rem; color: #b3ffcc; border-radius: 3px; margin-top: 5px;">
                    <strong>🧪 賦活の秘薬 効果適用中！</strong><br>
                    すべての回収ポイントが ＋${fukatsuCount} されています。
                </div>
            `;
        }
    }

    // 状態変化があれば一手戻る用のスナップショットを保存
    recordUndoStateIfChanged();
    updateUndoButtonUI();
}

function showDamagePopup(dmg) {
    const popup = document.createElement('div');
    popup.className = 'damage-popup';
    popup.innerText = `${dmg} DMG`;
    document.body.appendChild(popup);
    setTimeout(() => popup.remove(), 1300);
}

let selectedCardSource = 'hand'; // 'hand' or 'psychometry'
let selectedSummonIndex = null;
function openCardModal(card, index, isPassive = false, isCombo = false, isPsychometry = false, summonIdx = null) {
    selectedCardIndex = index;
    selectedCardSource = isPsychometry ? 'psychometry' : 'hand';
    selectedSummonIndex = summonIdx;
    const btnSummonToDiscard = document.getElementById('btn-summon-to-discard');
    if (btnSummonToDiscard) {
        if (summonIdx !== null) btnSummonToDiscard.classList.remove('hidden');
        else btnSummonToDiscard.classList.add('hidden');
    }
    els.mTitle.innerText = card.name;
    els.mCat.innerText = card.category;
    const dCost = getDisplayCost(card, player);
    els.mCost.innerText = dCost;
    if (dCost < card.cost) {
        els.mCost.style.color = '#ffcc00';
    } else {
        els.mCost.style.color = 'inherit';
    }
    els.mStr.innerText = card.strength;
    els.mDesc.innerHTML = card.effect;
    
    if (isCombo) {
        els.normalActions.classList.add('hidden');
        els.comboActions.classList.remove('hidden');
        els.btnComboLeft.disabled = index === 0;
        els.btnComboLeft.style.opacity = index === 0 ? '0.5' : '1';
        els.btnComboRight.disabled = index === currentCombo.length - 1;
        els.btnComboRight.style.opacity = index === currentCombo.length - 1 ? '0.5' : '1';
        
        if (els.btnComboUseEffect) {
            if (card.name === '影刃' || card.name === '破城撃') {
                if (card._kagejinUsed) {
                    els.btnComboUseEffect.innerText = '効果使用済み（廃棄予定）';
                    els.btnComboUseEffect.disabled = true;
                    els.btnComboUseEffect.classList.remove('hidden');
                } else {
                    els.btnComboUseEffect.innerText = '効果を使用（リアクション無効化等）';
                    els.btnComboUseEffect.disabled = false;
                    els.btnComboUseEffect.classList.remove('hidden');
                }
            } else {
                els.btnComboUseEffect.classList.add('hidden');
            }
        }
    } else {
        els.comboActions.classList.add('hidden');
        els.normalActions.classList.remove('hidden');
        if (isPassive) {
            els.btnUseCard.classList.add('hidden');
            if (els.btnSetCard) els.btnSetCard.classList.add('hidden');
            const btnDiscard = document.getElementById('btn-discard-card');
            if (btnDiscard) btnDiscard.classList.add('hidden'); // パッシブエリアのカードは捨てられない
            const btnVoid = document.getElementById('btn-void-card');
            if (btnVoid) btnVoid.classList.add('hidden');

            // 発動可能なパッシブ効果の判定
            if (els.btnTriggerPassive) {
                if (isPassive && card.isDisabled) {
                    els.btnTriggerPassive.classList.add('hidden');
                    return;
                }
                if (card.name === '錬金術師') {
                    els.btnTriggerPassive.innerText = '効果を発動';
                    els.btnTriggerPassive.classList.remove('hidden');
                } else if (card.name === '『ブーステッド』') {
                    if (player._boostedUsed) {
                        els.btnTriggerPassive.innerText = '使用済み';
                        els.btnTriggerPassive.disabled = true;
                        els.btnTriggerPassive.classList.remove('hidden');
                    } else {
                        els.btnTriggerPassive.innerText = '効果を発動（能力値+2）';
                        els.btnTriggerPassive.disabled = false;
                        els.btnTriggerPassive.classList.remove('hidden');
                    }
                } else if (card.name === '『キメラドライブ』') {
                    els.btnTriggerPassive.innerText = '効果を発動（合成）';
                    els.btnTriggerPassive.classList.remove('hidden');
                } else if (card.name === '『アポクリファ』') {
                    els.btnTriggerPassive.innerText = '効果を発動';
                    els.btnTriggerPassive.classList.remove('hidden');
                } else if (card.name === 'リアクティブアーマー') {
                    els.btnTriggerPassive.innerText = '効果を発動';
                    els.btnTriggerPassive.classList.remove('hidden');
                } else if (card.name === '武具錬成') {
                    els.btnTriggerPassive.innerText = '効果を共有';
                    els.btnTriggerPassive.classList.remove('hidden');
                } else if (card.name === '錬成の法') {
                    els.btnTriggerPassive.innerText = '効果を発動';
                    els.btnTriggerPassive.classList.remove('hidden');
                } else if (card.name === 'ハンドヘルドコンピュータ') {
                    els.btnTriggerPassive.innerText = '効果を発動（山札確認）';
                    els.btnTriggerPassive.classList.remove('hidden');
                } else if (card.name === 'ファミリア') {
                    els.btnTriggerPassive.innerText = '効果を発動';
                    els.btnTriggerPassive.classList.remove('hidden');
                } else if (summonIdx === null && (card.name === 'バディビースト' || card.name === '相棒の獣' || card.name === '相棒の鳥' || card.name === '相棒の竜' || card.name === 'アニマビークル')) {
                    els.btnTriggerPassive.innerText = '自身を召喚する';
                    els.btnTriggerPassive.classList.remove('hidden');
                } else if (card.name === '機工士') {
                    if (card.hasUsed) {
                        els.btnTriggerPassive.innerText = '使用済み (0/1)';
                        els.btnTriggerPassive.disabled = true;
                    } else {
                        els.btnTriggerPassive.innerText = 'C3以下の召喚全て回収 (1/1)';
                        els.btnTriggerPassive.disabled = false;
                    }
                    els.btnTriggerPassive.classList.remove('hidden');
                } else if (card.name === 'ライドオン') {
                    els.btnTriggerPassive.innerText = '回収フェイズ効果発動';
                    els.btnTriggerPassive.classList.remove('hidden');
} else if (card.name === '金の加護') {
                    els.btnTriggerPassive.innerText = '効果を発動';
                    els.btnTriggerPassive.classList.remove('hidden');
                } else if (card.name === '千里眼') {
                    els.btnTriggerPassive.innerText = '効果を発動（山札から1枚サーチ）';
                    els.btnTriggerPassive.disabled = false;
                    els.btnTriggerPassive.classList.remove('hidden');
                } else if (card.name === 'エレメンタラー') {
                    els.btnTriggerPassive.innerText = '効果を発動（対象ユニットの攻防＋2）';
                    els.btnTriggerPassive.classList.remove('hidden');
                } else if (card.name === 'ノーム') {
                    els.btnTriggerPassive.innerText = '効果を発動（ユニット廃棄）';
                    els.btnTriggerPassive.classList.remove('hidden');
                } else if (card.name === 'シルフ') {
                    els.btnTriggerPassive.innerText = '効果を発動（イニシアチブ＋5）';
                    els.btnTriggerPassive.classList.remove('hidden');
                } else if (card.name === '共同戦線') {
                    els.btnTriggerPassive.innerText = '効果を発動（味方のカードを使用）';
                    els.btnTriggerPassive.classList.remove('hidden');
                } else if (card.name === 'ウンディーネ') {
                    els.btnTriggerPassive.innerText = '効果を発動（廃棄札2枚を山札へ）';
                    els.btnTriggerPassive.classList.remove('hidden');
                } else if (card.name === 'サラマンダー') {
                    els.btnTriggerPassive.innerText = '効果を発動（ダメージ＋9）';
                    els.btnTriggerPassive.classList.remove('hidden');
                } else if (card.name === '『不死者』') {
                    if (player._undeadUsed) {
                        els.btnTriggerPassive.innerText = '使用済み';
                        els.btnTriggerPassive.disabled = true;
                        els.btnTriggerPassive.classList.remove('hidden');
                    } else {
                        els.btnTriggerPassive.innerText = '効果を発動（コスト3以下を無償回収）';
                        els.btnTriggerPassive.disabled = false;
                        els.btnTriggerPassive.classList.remove('hidden');
                    }
                } else {
                    els.btnTriggerPassive.classList.add('hidden');
                }
            }
        } else {
            if (els.btnTriggerPassive) els.btnTriggerPassive.classList.add('hidden');
            const btnDiscard = document.getElementById('btn-discard-card');
            if (btnDiscard) btnDiscard.classList.remove('hidden'); // 手札は捨てられる
            const btnVoid = document.getElementById('btn-void-card');
            if (btnVoid) btnVoid.classList.remove('hidden');
            const isReactionCard = card.category && card.category.includes('リアクション');
            if (!isGeneralMode && isReactionCard && card.name !== '『約束された呪い』') {
                els.btnUseCard.innerText = 'リアクション専用（防御/被弾から使用）';
                els.btnUseCard.disabled = true;
                els.btnUseCard.style.opacity = '0.5';
            } else {
                els.btnUseCard.innerText = (card.category && card.category.includes('パッシブ')) ? 'パッシブとして配置' : 'このカードを使用';
                els.btnUseCard.disabled = false;
                els.btnUseCard.style.opacity = '1';
            }
            els.btnUseCard.classList.remove('hidden');
            if (els.btnSetCard) {
                const hasTouzen = player.deck.passives.some(p => p.name === '闘禅一致' && !p.isDisabled);
                if (hasTouzen && card.category.includes('アクション') && !isReactionCard) {
                    els.btnSetCard.classList.remove('hidden');
                } else {
                    els.btnSetCard.classList.add('hidden');
                }
            }
        }
    }
    
    els.modal.classList.remove('hidden');
}

// Start
init();


    // 山札へ戻すモーダルのリスナー
    window.addEventListener('requestZanshinReturn', (e) => {
        const { actionCardIndexes, combo, callback } = e.detail;
        const modal = document.getElementById('zanshin-modal');
        const step1 = document.getElementById('zanshin-step1');
        const step2 = document.getElementById('zanshin-step2');
        const list = document.getElementById('zanshin-list');
        const btnYes = document.getElementById('btn-zanshin-yes');
        const btnNo = document.getElementById('btn-zanshin-no');
        const btnSkip = document.getElementById('btn-skip-zanshin');
        
        step1.classList.remove('hidden');
        step2.classList.add('hidden');
        
        btnYes.onclick = () => {
            step1.classList.add('hidden');
            step2.classList.remove('hidden');
            
            list.innerHTML = '';
            actionCardIndexes.forEach(idx => {
                const card = combo[idx];
                const div = document.createElement('div');
                div.className = 'card';
                div.innerHTML = `<div class="card-title">${card.name} (コスト${card.cost})</div><div class="card-effect">${card.effect}</div>`;
                addTooltip(div, card);
        div.addEventListener('click', () => {
                    modal.classList.add('hidden');
                    callback(idx);
                });
                list.appendChild(div);
            });
        };
        
        btnNo.onclick = () => {
            modal.classList.add('hidden');
            callback(-1);
        };
        
        btnSkip.onclick = () => {
            modal.classList.add('hidden');
            callback(-1);
        };
        
        modal.classList.remove('hidden');
    });

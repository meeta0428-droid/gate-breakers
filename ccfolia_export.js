// ココフォリア（CCFOLIA）ルームデータZIP生成モジュール（案B：オモテ面カード画像自動生成＋メモ欄に詳細テキスト）

function generateCcfoliaId(length = 20) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let id = '';
    for (let i = 0; i < length; i++) {
        id += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return id;
}

// 純JSによる標準SHA-256フォールバック（file:// 等の非SecureContextでも正確なハッシュを算出）
function sha256FallbackHex(bytes) {
    const K = new Uint32Array([
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
        0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
        0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
        0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
        0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
        0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ]);
    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;

    const len = bytes.length;
    const bitLenHi = Math.floor((len * 8) / 0x100000000);
    const bitLenLo = (len * 8) >>> 0;
    const paddedLen = Math.ceil((len + 9) / 64) * 64;
    const padded = new Uint8Array(paddedLen);
    padded.set(bytes);
    padded[len] = 0x80;
    const view = new DataView(padded.buffer);
    view.setUint32(paddedLen - 8, bitLenHi, false);
    view.setUint32(paddedLen - 4, bitLenLo, false);

    const w = new Uint32Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));

    for (let offset = 0; offset < paddedLen; offset += 64) {
        for (let i = 0; i < 16; i++) {
            w[i] = view.getUint32(offset + i * 4, false);
        }
        for (let i = 16; i < 64; i++) {
            const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
            const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
            w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
        }
        let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
        for (let i = 0; i < 64; i++) {
            const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
            const ch = (e & f) ^ (~e & g);
            const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
            const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
            const maj = (a & b) ^ (a & c) ^ (b & c);
            const temp2 = (S0 + maj) >>> 0;
            h = g; g = f; f = e; e = (d + temp1) >>> 0;
            d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
        }
        h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
        h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }

    return [h0, h1, h2, h3, h4, h5, h6, h7]
        .map(v => v.toString(16).padStart(8, '0'))
        .join('');
}

async function sha256Hex(buffer) {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    if (typeof crypto !== 'undefined' && crypto.subtle) {
        const hashBuffer = await crypto.subtle.digest('SHA-256', bytes);
        return Array.from(new Uint8Array(hashBuffer))
            .map(b => b.toString(16).padStart(2, '0'))
            .join('');
    }
    return sha256FallbackHex(bytes);
}

function canvasToJpegBuffer(canvas) {
    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
            if (!blob) {
                reject(new Error('カード画像の生成に失敗しました。'));
                return;
            }
            blob.arrayBuffer().then(resolve).catch(reject);
        }, 'image/jpeg', 0.9);
    });
}

function drawRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

function cleanEffectText(rawEffect) {
    if (!rawEffect) return '効果なし';
    return rawEffect
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/?[^>]+(>|$)/g, '')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&')
        .trim();
}

function wrapTextLines(ctx, text, maxWidth, maxLines) {
    const paragraphs = text.split('\n');
    const lines = [];
    let truncated = false;

    for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
        const para = paragraphs[pIdx];
        if (para === '') {
            if (lines.length < maxLines) lines.push('');
            continue;
        }
        let current = '';
        for (const ch of para) {
            const test = current + ch;
            if (ctx.measureText(test).width > maxWidth && current.length > 0) {
                lines.push(current);
                current = ch;
                if (lines.length >= maxLines) {
                    truncated = true;
                    break;
                }
            } else {
                current = test;
            }
        }
        if (truncated) break;
        if (current.length > 0) {
            lines.push(current);
            if (lines.length >= maxLines && pIdx < paragraphs.length - 1) {
                truncated = true;
                break;
            }
        }
    }

    if (truncated && lines.length > 0) {
        let last = lines[lines.length - 1];
        while (last.length > 1 && ctx.measureText(last + '…').width > maxWidth) {
            last = last.slice(0, -1);
        }
        lines[lines.length - 1] = last + '…';
    }

    return { lines, truncated };
}

function getCategoryTheme(category = '') {
    // パッシブカードはオモテ面を黄色系にする
    if (category.includes('パッシブ')) {
        return {
            bgTop: '#6e560a',
            bgBottom: '#2e2204',
            border: '#ffdf4d',
            badgeBg: 'rgba(255, 223, 77, 0.25)',
            badgeText: '#fff3b0',
            accent: '#ffe066'
        };
    }
    if (category.includes('肉体')) {
        return {
            bgTop: '#4a181c',
            bgBottom: '#1c090b',
            border: '#ff6b6b',
            badgeBg: 'rgba(255, 107, 107, 0.22)',
            badgeText: '#ffd0d0',
            accent: '#ff8a80'
        };
    }
    if (category.includes('知性')) {
        return {
            bgTop: '#162b4a',
            bgBottom: '#091221',
            border: '#66a3ff',
            badgeBg: 'rgba(102, 163, 255, 0.22)',
            badgeText: '#cfe3ff',
            accent: '#82b1ff'
        };
    }
    if (category.includes('精神')) {
        return {
            bgTop: '#153d26',
            bgBottom: '#081b11',
            border: '#66e699',
            badgeBg: 'rgba(102, 230, 153, 0.22)',
            badgeText: '#ccffe0',
            accent: '#69f0ae'
        };
    }
    return {
        bgTop: '#361b4a',
        bgBottom: '#150a1f',
        border: '#d699ff',
        badgeBg: 'rgba(214, 153, 255, 0.22)',
        badgeText: '#f0d6ff',
        accent: '#ea80fc'
    };
}

// カードオモテ面画像を生成（3:5比率 = 360x600、40x30プレイマットの width:3 / height:5 に完全一致）
function renderCardFrontCanvas(card) {
    const W = 360;
    const H = 600;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const theme = getCategoryTheme(card.category || '');

    // JPEG用下地塗りつぶし
    ctx.fillStyle = '#0d0f14';
    ctx.fillRect(0, 0, W, H);

    // 背景グラデーション
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, theme.bgTop);
    grad.addColorStop(1, theme.bgBottom);
    drawRoundRect(ctx, 4, 4, W - 8, H - 8, 22);
    ctx.fillStyle = grad;
    ctx.fill();

    // 外枠・内枠
    ctx.lineWidth = 6;
    ctx.strokeStyle = theme.border;
    ctx.stroke();

    drawRoundRect(ctx, 14, 14, W - 28, H - 28, 14);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.stroke();

    // カテゴリーバッジ（上部）
    drawRoundRect(ctx, 26, 26, W - 52, 42, 10);
    ctx.fillStyle = theme.badgeBg;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = theme.border;
    ctx.stroke();

    ctx.fillStyle = theme.badgeText;
    ctx.font = 'bold 20px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(card.category || 'カード', W / 2, 47);

    // カード名（中央上部・大きく高視認性）
    const titleBoxY = 82;
    const titleBoxH = 112;
    drawRoundRect(ctx, 26, titleBoxY, W - 52, titleBoxH, 12);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.fill();

    const nameStr = card.name || '';
    let titleFontSize = 32;
    if (nameStr.length > 10) titleFontSize = 26;
    if (nameStr.length > 14) titleFontSize = 22;
    ctx.font = `900 ${titleFontSize}px "Noto Sans JP", sans-serif`;
    const titleWrapped = wrapTextLines(ctx, nameStr, W - 76, 3);
    const titleLineH = titleFontSize + 8;
    const titleStartY = titleBoxY + titleBoxH / 2 - ((titleWrapped.lines.length - 1) * titleLineH) / 2;

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    titleWrapped.lines.forEach((line, idx) => {
        ctx.fillText(line, W / 2, titleStartY + idx * titleLineH);
    });

    // コスト / 強度 ボックス
    const statY = 210;
    const statH = 92;
    const statGap = 14;
    const statW = (W - 52 - statGap) / 2;

    // 左：コスト
    drawRoundRect(ctx, 26, statY, statW, statH, 12);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = theme.border;
    ctx.stroke();

    ctx.fillStyle = '#cccccc';
    ctx.font = 'bold 17px "Noto Sans JP", sans-serif';
    ctx.fillText('コスト', 26 + statW / 2, statY + 24);
    ctx.fillStyle = '#ffeb3b';
    ctx.font = '900 42px "Noto Sans JP", sans-serif';
    ctx.fillText(String(card.cost ?? 0), 26 + statW / 2, statY + 64);

    // 右：強度
    const rightX = 26 + statW + statGap;
    drawRoundRect(ctx, rightX, statY, statW, statH, 12);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = theme.border;
    ctx.stroke();

    ctx.fillStyle = '#cccccc';
    ctx.font = 'bold 17px "Noto Sans JP", sans-serif';
    ctx.fillText('強度', rightX + statW / 2, statY + 24);
    ctx.fillStyle = theme.accent;
    ctx.font = '900 42px "Noto Sans JP", sans-serif';
    ctx.fillText(`+${card.strength ?? 0}`, rightX + statW / 2, statY + 64);

    // 効果プレビュー領域（下部）
    const descY = 318;
    const descH = 234;
    drawRoundRect(ctx, 26, descY, W - 52, descH, 12);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.stroke();

    const effectPlain = cleanEffectText(card.effect || '');
    ctx.font = '400 18px "Noto Sans JP", sans-serif';
    ctx.fillStyle = '#f0f0f0';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const descWrapped = wrapTextLines(ctx, effectPlain, W - 80, 8);
    descWrapped.lines.forEach((line, idx) => {
        ctx.fillText(line, 40, descY + 14 + idx * 26);
    });

    // フッター注記（ジョブ名 & ホバー案内）
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.font = '700 13px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const jobLabel = card.job ? `[${card.job}] ` : '';
    ctx.fillText(`${jobLabel}※ホバーで全文表示`, W / 2, H - 26);

    return canvas;
}

// カードウラ面（デッキカバー）画像を生成（3:5比率 = 360x600）
function renderCardBackCanvas(subLabel = '山札') {
    const W = 360;
    const H = 600;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // JPEG用下地塗りつぶし
    ctx.fillStyle = '#0d0f14';
    ctx.fillRect(0, 0, W, H);

    const isPassive = subLabel.includes('パッシブ');
    const grad = ctx.createLinearGradient(0, 0, W, H);
    if (isPassive) {
        grad.addColorStop(0, '#2e1a47');
        grad.addColorStop(1, '#120a1f');
    } else {
        grad.addColorStop(0, '#10243e');
        grad.addColorStop(1, '#070e1a');
    }

    drawRoundRect(ctx, 4, 4, W - 8, H - 8, 22);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = isPassive ? '#d4af37' : '#4fc3f7';
    ctx.stroke();

    drawRoundRect(ctx, 18, 18, W - 36, H - 36, 14);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.stroke();

    // 中央のひし形紋章（ココフォリアの「○枚」表示が中央に収まるよう配置）
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = isPassive ? 'rgba(212, 175, 55, 0.45)' : 'rgba(79, 195, 247, 0.45)';
    ctx.lineWidth = 4;
    ctx.strokeRect(-72, -72, 144, 144);
    ctx.strokeRect(-52, -52, 104, 104);
    ctx.restore();

    // タイトルは上部寄りに配置して中央の「○枚」バッジと重ならないようにする
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 25px "Noto Sans JP", sans-serif';
    ctx.fillText('ゲートブレイカーズ！', W / 2, 118);

    ctx.fillStyle = isPassive ? '#ffd54f' : '#81d4fa';
    ctx.font = 'bold 15px "Noto Sans JP", sans-serif';
    ctx.fillText('GATE BREAKERS', W / 2, 152);

    // 下部ラベル（山札 / パッシブ）
    drawRoundRect(ctx, 70, H - 115, W - 140, 48, 12);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = isPassive ? '#ffd54f' : '#81d4fa';
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 22px "Noto Sans JP", sans-serif';
    ctx.fillText(subLabel, W / 2, H - 91);

    return canvas;
}

function buildCardMemo(card) {
    const effectPlain = cleanEffectText(card.effect || '');
    return `【${card.name}】\nカテゴリー：${card.category || ''}\nコスト：${card.cost ?? 0} / 強度：+${card.strength ?? 0}\n\n${effectPlain}`;
}

// DataURL（data:image/png;base64,... 等）をバイナリとMIMEタイプへ変換
function dataUrlToBinary(dataUrl) {
    const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl || '');
    if (!match) return null;
    const mimeType = match[1].toLowerCase();
    const b64 = match[2];
    const binaryStr = atob(b64);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
        bytes[i] = binaryStr.charCodeAt(i);
    }
    let ext = 'png';
    if (mimeType === 'image/jpeg' || mimeType === 'image/jpg') ext = 'jpeg';
    else if (mimeType === 'image/webp') ext = 'webp';
    else if (mimeType === 'image/gif') ext = 'gif';
    return { bytes, mimeType, ext };
}

function parseFullWidthInt(str) {
    if (!str) return 0;
    return parseInt(String(str).replace(/[０-９]/g, s => String.fromCharCode(s.charCodeAt(0) - 0xFEE0)), 10) || 0;
}

// キャラクターコマ（testroom.zip の version 1.1.0 スキーマ準拠）を生成
function buildCharacterEntity(playerObj, deckCards, mountainCards, passiveCards, iconFileName) {
    const profile = playerObj.profile || {};
    const charName = (profile.name && profile.name.trim()) || (playerObj.name && playerObj.name.trim()) || 'プレイヤー';

    const bodyMax = playerObj.stats?.body?.maxVal ?? 1;
    const bodyCur = playerObj.stats?.body?.currentVal ?? bodyMax;
    const intMax = playerObj.stats?.int?.maxVal ?? 1;
    const intCur = playerObj.stats?.int?.currentVal ?? intMax;
    const menMax = playerObj.stats?.men?.maxVal ?? 1;
    const menCur = playerObj.stats?.men?.currentVal ?? menMax;

    // 初期イニシアチブ（基礎値＋パッシブ補正）
    let initiative = bodyMax + intMax + menMax;
    for (const card of passiveCards) {
        if (!card || !card.effect) continue;
        const mPlus = card.effect.match(/イニシアチブ\s*[＋\+]\s*([0-9０-９]+)/);
        if (mPlus) initiative += parseFullWidthInt(mPlus[1]);
        const mMinus = card.effect.match(/イニシアチブ\s*[\-ー\-－]\s*([0-9０-９]+)/);
        if (mMinus) initiative -= parseFullWidthInt(mMinus[1]);
    }

    // 手札上限（基礎値 2+Lv ＋ パッシブ補正）
    let maxHand = 2 + (playerObj.level || 1);
    let ninjaApplied = false;
    for (const card of passiveCards) {
        if (!card || !card.effect) continue;
        if (card.name === '忍者') {
            if (!ninjaApplied) {
                maxHand += 1;
                ninjaApplied = true;
            }
            continue;
        }
        const hPlus = card.effect.match(/手札(?:上限)?\s*[＋\+]\s*([0-9０-９]+)/);
        if (hPlus) maxHand += parseFullWidthInt(hPlus[1]);
        const hMinus = card.effect.match(/手札(?:上限)?\s*[\-ー\-－]\s*([0-9０-９]+)/);
        if (hMinus) maxHand -= parseFullWidthInt(hMinus[1]);
    }

    const totalCost = deckCards.reduce((sum, c) => sum + (c.cost || 0), 0);
    const memoLines = [];
    if (profile.gender || profile.age) {
        memoLines.push(`性別：${profile.gender || '-'} / 年齢：${profile.age || '-'}`);
    }
    if (profile.appearance) memoLines.push(`外見：${profile.appearance}`);
    if (profile.memo) memoLines.push(profile.memo);
    if (passiveCards.length > 0) {
        memoLines.push(`【パッシブ】${passiveCards.map(c => c.name).join(' / ')}`);
    }

    return {
        name: charName,
        playerName: '',
        memo: memoLines.join('\n'),
        initiative,
        externalUrl: '',
        status: [
            { label: '肉体', value: bodyCur, max: bodyMax },
            { label: '知性', value: intCur, max: intMax },
            { label: '精神', value: menCur, max: menMax },
            { label: '山札', value: mountainCards.length, max: mountainCards.length },
            { label: '手札', value: 0, max: Math.max(0, maxHand) },
            { label: '捨札', value: 0, max: 0 },
            { label: '廃棄札', value: 0, max: 0 }
        ],
        params: [
            { label: 'Lv', value: String(playerObj.level || 1) },
            { label: 'デッキコスト', value: `${totalCost}/${playerObj.deckCapacity || 30}` }
        ],
        iconUrl: iconFileName || null,
        faces: [],
        x: -9,
        y: -3,
        z: 0,
        angle: 0,
        width: 4,
        height: 4,
        active: true,
        secret: false,
        invisible: false,
        hideStatus: false,
        color: '#888888',
        roomId: null,
        commands: '',
        speaking: false,
        diceSkin: {},
        order: 1
    };
}

export async function exportDeckToCcfoliaZip(deckCards, playerOrName = 'deck') {
    if (typeof JSZip === 'undefined') {
        throw new Error('ZIP生成ライブラリ(JSZip)の読み込みに失敗しました。ページを再読み込みしてください。');
    }

    const playerObj = (playerOrName && typeof playerOrName === 'object') ? playerOrName : null;
    const playerName = playerObj
        ? ((playerObj.profile && playerObj.profile.name) || playerObj.name || 'deck')
        : (playerOrName || 'deck');

    const zip = new JSZip();
    const resources = {};
    const frontImageCache = new Map(); // 同じカード名の画像は1回だけ生成して再利用

    const addImageCanvasToZip = async (canvas) => {
        const buffer = await canvasToJpegBuffer(canvas);
        // iOS Safari でのCanvasメモリ上限対策として変換後すぐに解放
        canvas.width = 0;
        canvas.height = 0;
        const hash = await sha256Hex(buffer);
        const fileName = `${hash}.jpeg`;
        if (!resources[fileName]) {
            zip.file(fileName, buffer);
            resources[fileName] = { type: 'image/jpeg' };
        }
        return fileName;
    };

    const addBinaryImageToZip = async (bytes, mimeType, ext) => {
        const hash = await sha256Hex(bytes);
        const fileName = `${hash}.${ext}`;
        if (!resources[fileName]) {
            zip.file(fileName, bytes);
            resources[fileName] = { type: mimeType };
        }
        return fileName;
    };

    const getCardFrontFileName = async (card) => {
        const cacheKey = `${card.name}|${card.category}|${card.cost}|${card.strength}|${card.effect}`;
        if (frontImageCache.has(cacheKey)) {
            return frontImageCache.get(cacheKey);
        }
        const canvas = renderCardFrontCanvas(card);
        const fileName = await addImageCanvasToZip(canvas);
        frontImageCache.set(cacheKey, fileName);
        return fileName;
    };

    const passiveCards = deckCards.filter(c => c.category && c.category.includes('パッシブ'));
    const mountainCards = deckCards.filter(c => !c.category || !c.category.includes('パッシブ'));

    const decks = {};
    const characters = {};
    let hasCharacter = false;
    let hasIcon = false;

    // キャラクターコマの同梱（playerオブジェクトが渡された場合）
    if (playerObj) {
        let iconFileName = null;
        const iconDataUrl = playerObj.profile && playerObj.profile.iconDataUrl;
        if (iconDataUrl) {
            const parsed = dataUrlToBinary(iconDataUrl);
            if (parsed) {
                iconFileName = await addBinaryImageToZip(parsed.bytes, parsed.mimeType, parsed.ext);
                hasIcon = true;
            }
        }
        characters[generateCcfoliaId()] = buildCharacterEntity(
            playerObj,
            deckCards,
            mountainCards,
            passiveCards,
            iconFileName
        );
        hasCharacter = true;
    }

    // 山札（パッシブ以外のカード）
    if (mountainCards.length > 0) {
        const backFileName = await addImageCanvasToZip(renderCardBackCanvas('山札'));
        const items = {};
        for (const card of mountainCards) {
            const frontFileName = await getCardFrontFileName(card);
            items[generateCcfoliaId()] = {
                imageUrl: frontFileName,
                memo: buildCardMemo(card),
                textSetting: {
                    content: '',
                    size: 'medium',
                    color: '#fff',
                    align: 'center'
                }
            };
        }
        decks[generateCcfoliaId()] = {
            x: -4,
            y: -3,
            z: 99,
            zIndex: 1,
            width: 3,
            height: 5,
            locked: false,
            freezed: false,
            coverImageUrl: backFileName,
            items
        };
    }

    // パッシブカード束（パッシブカードがある場合）
    if (passiveCards.length > 0) {
        const passiveBackFileName = await addImageCanvasToZip(renderCardBackCanvas('パッシブ'));
        const items = {};
        for (const card of passiveCards) {
            const frontFileName = await getCardFrontFileName(card);
            items[generateCcfoliaId()] = {
                imageUrl: frontFileName,
                memo: buildCardMemo(card),
                textSetting: {
                    content: '',
                    size: 'medium',
                    color: '#fff',
                    align: 'center'
                }
            };
        }
        decks[generateCcfoliaId()] = {
            x: 1,
            y: -3,
            z: 99,
            zIndex: 2,
            width: 3,
            height: 5,
            locked: false,
            freezed: false,
            coverImageUrl: passiveBackFileName,
            items
        };
    }

    // ココフォリアの最新ルームデータ形式（version 1.1.0）
    const roomData = {
        meta: {
            version: '1.1.0'
        },
        entities: {
            room: {
                defaultAnonymousRole: null,
                backgroundUrl: null,
                foregroundUrl: null,
                embedUrl: null,
                thumbnailUrl: null,
                mapType: null,
                fieldWidth: 40,
                fieldHeight: 30,
                fieldObjectFit: 'fill',
                alignWithGrid: true,
                messageChannels: [],
                messageGroups: [],
                markers: {},
                mediaRef: null,
                monitored: false,
                soundRef: null,
                sceneId: null,
                archived: false,
                backgroundColor: '',
                variables: [],
                underConstruction: false,
                hidden3dDice: false,
                initialSavedata: null,
                displayGrid: false,
                gridSize: 1,
                enableCrossfade: false,
                crossfadeDuration: 1,
                allowDuplicate: false
            },
            items: {},
            decks,
            notes: {},
            characters,
            effects: {},
            scenes: {},
            savedatas: {},
            snapshots: {}
        },
        resources
    };

    const jsonBytes = new TextEncoder().encode(JSON.stringify(roomData));
    const dataHash = await sha256Hex(jsonBytes);

    zip.file('__data.json', jsonBytes);
    // ココフォリアのルームZIPインポートに必要な整合性チェックファイル（"0." + __data.jsonのSHA-256）
    zip.file('.token', `0.${dataHash}`);

    const zipBlob = await zip.generateAsync({
        type: 'blob',
        mimeType: 'application/zip',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 }
    });
    const url = URL.createObjectURL(zipBlob);
    const a = document.createElement('a');
    const safeName = (playerName || 'deck').replace(/[^a-zA-Z0-9_-]/g, '') || 'deck';
    a.href = url;
    a.download = `gatebreakers_ccfolia_${safeName}.zip`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    // iPhone Safariのダウンロード確認ダイアログ操作時間を考慮して長めに保持
    setTimeout(() => URL.revokeObjectURL(url), 60000);

    return {
        mountainCount: mountainCards.length,
        passiveCount: passiveCards.length,
        hasCharacter,
        hasIcon
    };
}

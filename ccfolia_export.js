// ココフォリア（CCFOLIA）ルームデータZIP生成モジュール（案B：オモテ面カード画像自動生成＋メモ欄に詳細テキスト）

function generateCcfoliaId(length = 20) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let id = '';
    for (let i = 0; i < length; i++) {
        id += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return id;
}

async function sha256Hex(buffer) {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
        const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
        return Array.from(new Uint8Array(hashBuffer))
            .map(b => b.toString(16).padStart(2, '0'))
            .join('');
    }
    // 非HTTPS環境向けフォールバック
    const bytes = new Uint8Array(buffer);
    let h1 = 0xdeadbeef;
    let h2 = 0x41c6ce57;
    for (let i = 0; i < bytes.length; i++) {
        h1 = Math.imul(h1 ^ bytes[i], 2654435761);
        h2 = Math.imul(h2 ^ bytes[i], 1597334677);
    }
    return (
        (h1 >>> 0).toString(16).padStart(8, '0') +
        (h2 >>> 0).toString(16).padStart(8, '0') +
        Date.now().toString(16).padStart(16, '0') +
        Math.random().toString(16).slice(2).padEnd(32, '0').slice(0, 32)
    );
}

function canvasToPngBuffer(canvas) {
    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
            if (!blob) {
                reject(new Error('カード画像の生成に失敗しました。'));
                return;
            }
            blob.arrayBuffer().then(resolve).catch(reject);
        }, 'image/png');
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

// カードオモテ面画像を生成（9:14比率 = 360x560）
function renderCardFrontCanvas(card) {
    const W = 360;
    const H = 560;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const theme = getCategoryTheme(card.category || '');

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
    const descH = 198;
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
    const descWrapped = wrapTextLines(ctx, effectPlain, W - 80, 7);
    descWrapped.lines.forEach((line, idx) => {
        ctx.fillText(line, 40, descY + 14 + idx * 25);
    });

    // フッター注記（ジョブ名 & ホバー案内）
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.font = '700 13px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const jobLabel = card.job ? `[${card.job}] ` : '';
    ctx.fillText(`${jobLabel}※ホバーで全文表示`, W / 2, H - 28);

    return canvas;
}

// カードウラ面（デッキカバー）画像を生成（9:14比率 = 360x560）
function renderCardBackCanvas(subLabel = '山札') {
    const W = 360;
    const H = 560;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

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

    // 中央のひし形紋章
    ctx.save();
    ctx.translate(W / 2, H / 2 - 20);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = isPassive ? 'rgba(212, 175, 55, 0.45)' : 'rgba(79, 195, 247, 0.45)';
    ctx.lineWidth = 4;
    ctx.strokeRect(-75, -75, 150, 150);
    ctx.strokeRect(-55, -55, 110, 110);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 26px "Noto Sans JP", sans-serif';
    ctx.fillText('ゲートブレイカーズ！', W / 2, H / 2 - 36);

    ctx.fillStyle = isPassive ? '#ffd54f' : '#81d4fa';
    ctx.font = 'bold 16px "Noto Sans JP", sans-serif';
    ctx.fillText('GATE BREAKERS', W / 2, H / 2);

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

export async function exportDeckToCcfoliaZip(deckCards, playerName = 'deck') {
    if (typeof JSZip === 'undefined') {
        throw new Error('ZIP生成ライブラリ(JSZip)の読み込みに失敗しました。ページを再読み込みしてください。');
    }

    const zip = new JSZip();
    const resources = {};
    const frontImageCache = new Map(); // 同じカード名の画像は1回だけ生成して再利用

    const addImageCanvasToZip = async (canvas) => {
        const buffer = await canvasToPngBuffer(canvas);
        const hash = await sha256Hex(buffer);
        const fileName = `${hash}.png`;
        if (!resources[fileName]) {
            zip.file(fileName, buffer);
            resources[fileName] = { type: 'image/png' };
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
            x: -5,
            y: -8,
            z: 99,
            zIndex: 1,
            width: 9,
            height: 14,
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
            x: 6,
            y: -8,
            z: 99,
            zIndex: 2,
            width: 9,
            height: 14,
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
            characters: {},
            effects: {},
            scenes: {},
            savedatas: {},
            snapshots: {}
        },
        resources
    };

    zip.file('__data.json', JSON.stringify(roomData));

    const zipBlob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(zipBlob);
    const a = document.createElement('a');
    const safeName = (playerName || 'deck').replace(/[^a-zA-Z0-9_-]/g, '') || 'deck';
    a.href = url;
    a.download = `gatebreakers_ccfolia_${safeName}.zip`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 5000);

    return {
        mountainCount: mountainCards.length,
        passiveCount: passiveCards.length
    };
}

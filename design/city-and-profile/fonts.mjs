/**
 * The pictures must have the letters an Android phone has (Roboto, and Noto Sans for each Indian script). Without them
 * Chrome falls back to Unifont, a bitmap font: Telugu then looks spread apart, and its lines break elsewhere.
 * Before every shoot: export FONTCONFIG_FILE=/home/claude/riya-tmp/fonts.conf
 */
const SAMPLE = 'Aa \u20b9 తెలుగు ధర हिन्दी दाम தமிழ் ಕನ್ನಡ मराठी'
/** Stops with an error when any words on the page are drawn in Unifont. `cdp`: context.newCDPSession(page). */
export async function noUnifont(cdp, where) {
  await cdp.send('DOM.enable'); await cdp.send('CSS.enable')
  const { root } = await cdp.send('DOM.getDocument', { depth: -1 })
  const ids = []
  const walk = (n) => { if (n.nodeName === 'BODY' || n.parentIsBody) for (const c of n.children ?? []) c.parentIsBody = true; if (n.parentIsBody && (n.children ?? []).some((c) => c.nodeType === 3 && c.nodeValue.trim())) ids.push(n.nodeId); for (const c of n.children ?? []) walk(c) }
  walk(root)
  const used = new Set()
  for (const nodeId of ids) for (const f of (await cdp.send('CSS.getPlatformFontsForNode', { nodeId })).fonts) used.add(f.familyName)
  const bad = [...used].filter((f) => /unifont/i.test(f))
  if (bad.length) throw new Error(`STOPPED: ${where} is drawn in ${bad.join(', ')}. Run: export FONTCONFIG_FILE=/home/claude/riya-tmp/fonts.conf`)
  return used
}
/** The same for every script at once, before the first picture. */
export async function checkFonts(page) {
  await page.setContent(`<body><p style="font-family:system-ui">${SAMPLE}</p><p style="font-family:Poppins,system-ui">${SAMPLE}</p></body>`)
  const used = await noUnifont(await page.context().newCDPSession(page), 'the font check')
  if (![...used].some((f) => /telugu/i.test(f))) throw new Error(`STOPPED: no Noto Sans Telugu (Chrome uses ${[...used].join(', ')}). Run: export FONTCONFIG_FILE=/home/claude/riya-tmp/fonts.conf`)
  return used
}

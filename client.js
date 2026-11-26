window.__ModuleLoader__.load({
  id: 'dsh-wallpaper',
  factory(require) {
    try {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useCallback } = React

    const API = '/dsh-wallpaper'
    const STORAGE_KEY = 'dsh-wallpaper:v1'
    const PRESETS = [
      { id: 'auto', label: '跟随主题', css: '' },
      { id: 'aurora', label: '极光', css: 'linear-gradient(135deg,#0f2027 0%,#203a43 45%,#2c5364 100%)' },
      { id: 'sunset', label: '落日', css: 'linear-gradient(135deg,#ff7e5f 0%,#feb47b 100%)' },
      { id: 'ink', label: '水墨', css: 'radial-gradient(circle at 30% 20%,#eef2f7 0%,#c9d6e4 55%,#8fa6bb 100%)' },
      { id: 'night', label: '夜幕', css: 'radial-gradient(circle at 70% 30%,#1b2735 0%,#090a0f 75%)' },
    ]
    const DEFAULTS = { enabled: true, kind: 'preset', preset: 'auto', itemId: null, itemTitle: '', dim: 0.2, panel: 0.62, sidebar: 0.35, boot: true, bootForce: true, bootSound: true }

    // Diagnostic channel: the Host half keeps what the page reports, so a
    // failure that never reaches a visible control is still observable.
    const errors = []
    let settingsInjected = false
    function report(payload) {
      try {
        const body = JSON.stringify({
          ...payload,
          errors: errors.slice(-6),
          at: Date.now(),
          href: typeof location === 'undefined' ? '' : location.href,
        })
        fetch(`${API}/report`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body,
          keepalive: true,
        }).catch(() => {})
      } catch (error) {
        // Diagnostics must never break the page.
      }
    }
    report({ stage: 'factory-loaded' })

    const state = { ...DEFAULTS }
    const listeners = new Set()
    let hostCtx
    let layerEl
    let videoEl
    let overlayEl
    let tokenDispose
    let currentMedia = ''

    function notify() {
      for (const listener of [...listeners]) {
        try {
          listener()
        } catch (error) {
          console.error('[wallpaper] listener failed', error)
        }
      }
    }

    function subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    }

    function persist() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
      } catch (error) {
        console.warn('[wallpaper] cannot persist state', error)
      }
    }

    function restore() {
      try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
        for (const key of Object.keys(DEFAULTS)) if (saved[key] !== undefined) state[key] = saved[key]
      } catch (error) {
        console.warn('[wallpaper] cannot read state', error)
      }
    }

    function update(patch) {
      Object.assign(state, patch)
      persist()
      render()
      notify()
    }

    /** The fixed full-window layer sits behind the application content. */
    function ensureLayer() {
      if (layerEl !== undefined && layerEl.isConnected) return
      layerEl = document.createElement('div')
      layerEl.setAttribute('data-dsh-wallpaper', '')
      layerEl.style.position = 'fixed'
      layerEl.style.inset = '0'
      layerEl.style.zIndex = '-1'
      layerEl.style.pointerEvents = 'none'
      layerEl.style.overflow = 'hidden'
      layerEl.style.backgroundPosition = 'center'
      layerEl.style.backgroundSize = 'cover'
      layerEl.style.backgroundRepeat = 'no-repeat'
      overlayEl = document.createElement('div')
      overlayEl.style.position = 'absolute'
      overlayEl.style.inset = '0'
      overlayEl.style.background = '#000'
      overlayEl.style.transition = 'opacity .25s ease'
      layerEl.append(overlayEl)
      document.body.prepend(layerEl)
    }

    function ensureVideo(src) {
      if (videoEl === undefined || !videoEl.isConnected) {
        videoEl = document.createElement('video')
        videoEl.muted = true
        videoEl.loop = true
        videoEl.autoplay = true
        videoEl.playsInline = true
        videoEl.setAttribute('muted', '')
        videoEl.setAttribute('playsinline', '')
        videoEl.style.position = 'absolute'
        videoEl.style.inset = '0'
        videoEl.style.width = '100%'
        videoEl.style.height = '100%'
        videoEl.style.objectFit = 'cover'
        layerEl.prepend(videoEl)
        currentMedia = ''
      }
      if (currentMedia !== src) {
        currentMedia = src
        videoEl.src = src
        const played = videoEl.play()
        if (played !== undefined && typeof played.catch === 'function') played.catch(() => {})
      }
    }

    function removeVideo() {
      if (videoEl === undefined) return
      try {
        videoEl.pause()
        videoEl.removeAttribute('src')
        videoEl.load()
      } catch (error) {
        console.warn('[wallpaper] cannot release video', error)
      }
      videoEl.remove()
      videoEl = undefined
      currentMedia = ''
    }

    function applyTokens(ctx) {
      if (tokenDispose !== undefined) {
        tokenDispose()
        tokenDispose = undefined
      }
      if (ctx === undefined) return
      const alpha = Math.round(state.panel * 100) / 100
      const sidebar = Math.round(state.sidebar * 100) / 100
      tokenDispose = ctx.theme.overrideTokens('dsh-wallpaper', {
        '--dsw-alias-bg-base': { light: 'transparent', dark: 'transparent' },
        '--dsw-alias-bg-layer-1': { light: `rgba(255,255,255,${alpha})`, dark: `rgba(22,24,30,${alpha})` },
        '--dsw-alias-bg-layer-2': { light: `rgba(246,248,252,${alpha})`, dark: `rgba(30,33,40,${alpha})` },
        '--dsw-specific-sidebar-fill': { light: `rgba(250,251,253,${sidebar})`, dark: `rgba(15,17,22,${sidebar})` },
      })
    }

    function teardown() {
      removeVideo()
      if (layerEl !== undefined) {
        layerEl.remove()
        layerEl = undefined
        overlayEl = undefined
      }
      applyTokens(undefined)
    }

    function currentScheme() {
      try {
        return hostCtx.theme.getTheme().active.colorScheme === 'dark' ? 'dark' : 'light'
      } catch (error) {
        return 'light'
      }
    }

    function render() {
      if (!state.enabled) {
        teardown()
        return
      }
      ensureLayer()
      const presetId = state.preset === 'auto' ? (currentScheme() === 'dark' ? 'night' : 'ink') : state.preset
      const preset = PRESETS.find(entry => entry.id === presetId) ?? PRESETS[2]
      if (state.kind === 'video' && typeof state.itemId === 'string' && state.itemId !== '') {
        ensureVideo(`${API}/media/${encodeURIComponent(state.itemId)}`)
        layerEl.style.backgroundImage = 'none'
      } else {
        removeVideo()
        layerEl.style.backgroundImage = preset.css
      }
      if (overlayEl !== undefined) overlayEl.style.opacity = String(state.dim)
      applyTokens(hostCtx)
    }

    const S = {
      root: { display: 'grid', gap: '14px', padding: '4px 2px 8px', color: 'var(--dsw-alias-label-primary, inherit)' },
      row: { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' },
      head: { display: 'flex', gap: '10px', alignItems: 'baseline', flexWrap: 'wrap' },
      muted: { fontSize: '12px', color: 'var(--dsw-alias-label-secondary, inherit)' },
      section: { display: 'grid', gap: '8px' },
      label: { fontSize: '12px', fontWeight: 600, color: 'var(--dsw-alias-label-secondary, inherit)' },
      button: {
        appearance: 'none',
        border: '1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.35))',
        background: 'var(--dsw-alias-bg-layer-2, transparent)',
        color: 'inherit',
        borderRadius: '8px',
        padding: '6px 10px',
        fontSize: '12px',
        cursor: 'pointer',
      },
      active: { borderColor: 'var(--dsw-alias-brand-primary, #3b6fd4)', boxShadow: 'inset 0 0 0 1px var(--dsw-alias-brand-primary, #3b6fd4)' },
      grid: { display: 'grid', gap: '8px', gridTemplateColumns: 'repeat(auto-fill, minmax(132px, 1fr))' },
      tile: {
        position: 'relative',
        aspectRatio: '16 / 9',
        borderRadius: '8px',
        overflow: 'hidden',
        border: '1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.35))',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        cursor: 'pointer',
        padding: 0,
        color: 'inherit',
        textAlign: 'left',
      },
      tileTitle: {
        position: 'absolute',
        inset: 'auto 0 0 0',
        padding: '3px 6px',
        fontSize: '11px',
        lineHeight: 1.25,
        background: 'rgba(0,0,0,.55)',
        color: '#fff',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      },
      slider: { width: '160px', accentColor: 'var(--dsw-alias-brand-primary, #3b6fd4)' },
    }

    function WallpaperSettings() {
      const [library, setLibrary] = useState({ status: 'loading' })
      const [, bump] = useState(0)
      useEffect(() => subscribe(() => bump(value => value + 1)), [])
      const load = useCallback(() => {
        setLibrary({ status: 'loading' })
        fetch(`${API}/library`, { headers: { accept: 'application/json' }, cache: 'no-store' })
          .then(response => (response.ok ? response.json() : Promise.reject(new Error(`HTTP ${response.status}`))))
          .then(value => setLibrary({ status: 'ready', ...value }))
          .catch(error => setLibrary({ status: 'error', message: String((error && error.message) || error) }))
      }, [])
      useEffect(() => {
        load()
      }, [load])

      const items = library.status === 'ready' && Array.isArray(library.items) ? library.items : []
      const current = state.kind === 'video'
        ? (state.itemTitle === '' ? '本地视频' : state.itemTitle)
        : (PRESETS.find(entry => entry.id === state.preset) ?? PRESETS[0]).label

      return h('div', { style: S.root },
        h('div', { style: S.head },
          h('strong', null, '壁纸'),
          h('span', { style: S.muted }, state.enabled ? `当前：${current}` : '已关闭'),
          h('button', { style: S.button, onClick: () => update({ enabled: !state.enabled }) }, state.enabled ? '关闭壁纸' : '开启壁纸'),
          h('button', { style: S.button, onClick: load }, '重新扫描')),
        h('div', { style: S.section },
          h('span', { style: S.label }, '纯色渐变（不依赖本机文件）'),
          h('div', { style: S.row }, ...PRESETS.map(preset => h('button', {
            key: preset.id,
            style: { ...S.button, ...(state.kind !== 'video' && state.preset === preset.id ? S.active : {}) },
            onClick: () => update({ kind: 'preset', preset: preset.id }),
          }, preset.label)))),
        h('div', { style: S.section },
          h('span', { style: S.label }, '启动动画 · 赛博朋克'),
          h('div', { style: S.row },
            h('button', {
              style: { ...S.button, ...(state.boot === true ? S.active : {}) },
              onClick: () => update({ boot: state.boot !== true }),
            }, state.boot === true ? '已开启' : '已关闭'),
            h('button', {
              style: { ...S.button, ...(state.bootForce === true ? S.active : {}) },
              onClick: () => update({ bootForce: state.bootForce !== true }),
            }, state.bootForce === true ? '忽略减少动效：开' : '忽略减少动效：关'),
            h('button', {
              style: { ...S.button, ...(state.bootSound === true ? S.active : {}) },
              onClick: () => update({ bootSound: state.bootSound !== true }),
            }, state.bootSound === true ? '音效：开' : '音效：关'),
            h('button', { style: S.button, onClick: () => playBoot(true) }, '预览启动动画'))),
        h('div', { style: S.section },
          h('span', { style: S.label }, library.status === 'ready'
            ? `本机 Wallpaper Engine 视频（${items.length}）`
            : library.status === 'error' ? '本机库读取失败' : '正在扫描本机库…'),
          library.status === 'error' ? h('span', { style: S.muted }, library.message) : null,
          library.status === 'ready' && items.length === 0
            ? h('span', { style: S.muted }, '没有找到可播放的视频条目。仅支持 Wallpaper Engine 的 Video 类型；Scene/Web 类型无法在本插件中播放。')
            : null,
          library.status === 'ready' && items.length > 0
            ? h('div', { style: S.grid }, ...items.map(item => h('button', {
              key: item.id,
              title: item.title,
              style: {
                ...S.tile,
                ...(state.kind === 'video' && state.itemId === item.id ? S.active : {}),
                backgroundImage: item.cover ? `url("${API}/cover/${encodeURIComponent(item.id)}")` : undefined,
              },
              onClick: () => update({ kind: 'video', itemId: item.id, itemTitle: item.title }),
            }, h('span', { style: S.tileTitle }, item.title))))
            : null),
        h('div', { style: S.section },
          h('span', { style: S.label }, `壁纸暗化 ${Math.round(state.dim * 100)}%`),
          h('input', {
            type: 'range', min: 0, max: 0.7, step: 0.05, value: state.dim, style: S.slider,
            onChange: event => update({ dim: Number(event.target.value) }),
          }),
          h('span', { style: S.label }, `面板不透明度 ${Math.round(state.panel * 100)}%`),
          h('input', {
            type: 'range', min: 0, max: 1, step: 0.02, value: state.panel, style: S.slider,
            onChange: event => update({ panel: Number(event.target.value) }),
          }),
          h('span', { style: S.label }, `侧边栏不透明度 ${Math.round(state.sidebar * 100)}%`),
          h('input', {
            type: 'range', min: 0, max: 1, step: 0.02, value: state.sidebar, style: S.slider,
            onChange: event => update({ sidebar: Number(event.target.value) }),
          })),
        h('span', { style: S.muted },
          '只读取本机 Wallpaper Engine 数据，不上传、不下载、不消耗模型 token。改动立即生效，并按浏览器保存。'),
        library.status === 'ready' && Array.isArray(library.roots) && library.roots.length > 0
          ? h('details', null,
            h('summary', { style: S.muted }, '扫描详情'),
            h('pre', { style: { ...S.muted, whiteSpace: 'pre-wrap', margin: 0 } },
              `Steam 库：\n${library.roots.join('\n')}\n创意工坊条目：${library.workshop ?? 0}\n可播放视频：${library.found ?? items.length}\n跳过：${library.skipped ?? 0}`))
          : null)
    }

    function diagnostics() {
      const layer = layerEl !== undefined && layerEl.isConnected ? layerEl : undefined
      let topElement = null
      try {
        const element = document.elementFromPoint(Math.round(innerWidth / 2), Math.round(innerHeight / 2))
        if (element !== null && element !== undefined) topElement = `${element.tagName.toLowerCase()}#${element.id}`
      } catch (error) {
        errors.push(`elementFromPoint: ${String((error && error.message) || error)}`)
      }
      const bodyStyle = getComputedStyle(document.body)
      const layerStyle = layer === undefined ? undefined : getComputedStyle(layer)
      const rect = layer === undefined ? undefined : layer.getBoundingClientRect()
      const samples = []
      for (const [fx, fy] of [[0.5, 0.15], [0.5, 0.5], [0.5, 0.85], [0.12, 0.5], [0.9, 0.5]]) {
        const point = [Math.round(innerWidth * fx), Math.round(innerHeight * fy)]
        const chain = []
        try {
          let element = document.elementFromPoint(point[0], point[1])
          let depth = 0
          while (element !== null && element !== undefined && depth < 14) {
            const style = getComputedStyle(element)
            const background = style.backgroundColor
            if (depth === 0 || background !== 'rgba(0, 0, 0, 0)') {
              chain.push(`${element.tagName.toLowerCase()}#${element.id} bg=${background}`.slice(0, 110))
            }
            element = element.parentElement
            depth += 1
          }
          chain.push(`html bg=${getComputedStyle(document.documentElement).backgroundColor}`)
        } catch (error) {
          chain.push(`failed: ${String((error && error.message) || error)}`)
        }
        samples.push({ point, chain })
      }
      return {
        stage: 'applied',
        enabled: state.enabled,
        kind: state.kind,
        preset: state.preset,
        viewport: [innerWidth, innerHeight],
        layer: layer === undefined ? null : {
          parent: layer.parentElement === null ? null : layer.parentElement.tagName.toLowerCase(),
          position: layerStyle.position,
          zIndex: layerStyle.zIndex,
          opacity: layerStyle.opacity,
          width: Math.round(rect.width),
          height: Math.round(rect.height),
          backgroundImage: layerStyle.backgroundImage.slice(0, 100),
          hasVideo: videoEl !== undefined,
        },
        body: {
          backgroundImage: bodyStyle.backgroundImage.slice(0, 120),
          backgroundColor: bodyStyle.backgroundColor,
          base: bodyStyle.getPropertyValue('--dsw-alias-bg-base').trim(),
          layer1: bodyStyle.getPropertyValue('--dsw-alias-bg-layer-1').trim(),
        },
        topElement,
        settingsInjected,
        samples,
        activatedAt,
        bootOutcome,
        bootEnabled: state.boot,
        reducedMotion: prefersReducedMotion(),
      }
    }

    // ---- three-phase boot sequence (dark → light) -----------------------
    // Product wordmark only: no vendor logo or product name is reproduced here.
    // Change these two constants to put your own name on the splash.
    const BOOT_CN = '视觉层'
    const BOOT_EN = 'DSH VISUAL LAYER'
    const BOOT_STEPS = ['TOKENS', 'WALLPAPER', 'LIBRARY']
    const BOOT_CSS = [
      '#dsh-boot{--ink:#fff;--paper:#000;position:fixed;inset:0;z-index:2147483000;overflow:hidden;',
      'display:grid;place-items:center;background:var(--paper);color:var(--ink);',
      'font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;user-select:none;cursor:default;',
      'transition:background-color .5s ease,color .5s ease;animation:dsh-fade .3s ease-out both}',
      '#dsh-boot.light{--ink:#111;--paper:#fafafa}',
      '#dsh-boot::before{content:"";position:absolute;inset:0;pointer-events:none;opacity:.3;',
      'background:radial-gradient(circle at 50% 50%,transparent 38%,rgba(120,120,120,.4) 100%)}',
      '#dsh-boot .spot{position:absolute;left:var(--mx,50%);top:var(--my,50%);width:560px;height:560px;',
      'margin:-280px 0 0 -280px;border-radius:50%;pointer-events:none;opacity:.055;',
      'background:radial-gradient(circle,currentColor,transparent 62%)}',
      '#dsh-boot .rule{position:absolute;left:50%;top:50%;width:min(560px,70vw);height:1px;',
      'background:currentColor;opacity:.5;transform:translate(-50%,-50%) scaleX(0);',
      'animation:dsh-rule .55s cubic-bezier(.2,.8,.2,1) .05s both}',
      '#dsh-boot .stack{position:relative;display:flex;flex-direction:column;align-items:center;gap:22px}',
      '#dsh-boot .ringwrap{position:relative;width:204px;height:204px;display:grid;place-items:center}',
      '#dsh-boot .ring{position:absolute;inset:0;width:100%;height:100%;overflow:visible;',
      'animation:dsh-in .5s ease-out .35s both;transition:filter .5s ease}',
      '#dsh-boot .ring circle{fill:none;stroke:currentColor}',
      '#dsh-boot .ring .track{stroke-width:1;opacity:.16}',
      '#dsh-boot .ring .arc{stroke-width:2;stroke-linecap:round;stroke-dasharray:628.3;stroke-dashoffset:628.3;',
      'transform:rotate(-90deg);transform-origin:50% 50%;',
      'animation:dsh-ring 3.4s cubic-bezier(.32,0,.2,1) .45s forwards}',
      '#dsh-boot.hot .ring{filter:drop-shadow(0 0 9px currentColor)}',
      '#dsh-boot.done .ring{filter:drop-shadow(0 0 16px currentColor)}',
      '#dsh-boot .inside{position:relative;display:flex;flex-direction:column;align-items:center;gap:7px;',
      'width:150px;text-align:center}',
      '#dsh-boot .cn{font-family:system-ui,"Microsoft YaHei","PingFang SC",sans-serif;font-size:15px;',
      'font-weight:600;letter-spacing:.22em;text-indent:.22em;',
      'animation:dsh-rise .6s ease-out .5s both;transition:opacity .35s ease}',
      '#dsh-boot.light .cn{opacity:0}',
      '#dsh-boot .steps{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;',
      'justify-content:center;gap:6px;opacity:0;transition:opacity .4s ease}',
      '#dsh-boot.light .steps{opacity:1}',
      '#dsh-boot .step{font-size:9.5px;letter-spacing:.22em;opacity:0;transition:opacity .35s ease,color .35s ease}',
      '#dsh-boot .step.on{opacity:.55}',
      '#dsh-boot .en{font-size:10px;letter-spacing:.62em;text-indent:.62em;opacity:.5;',
      'animation:dsh-rise .6s ease-out .62s both;transition:opacity .35s ease}',
      '#dsh-boot.light .en{opacity:.35}',
      '#dsh-boot .welcome{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;',
      'justify-content:center;gap:12px;opacity:0;transition:opacity .5s ease}',
      '#dsh-boot.welcome-on .welcome{opacity:1}',
      '#dsh-boot.welcome-on .ringwrap{opacity:.12;transition:opacity .6s ease}',
      '#dsh-boot .w-to{font-size:9px;letter-spacing:.5em;text-indent:.5em;opacity:.5}',
      '#dsh-boot .w-name{font-size:21px;font-weight:600;letter-spacing:.3em;text-indent:.3em}',
      '#dsh-boot .w-line{width:58px;height:1px;background:currentColor;opacity:.4}',
      '#dsh-boot .hint{position:absolute;left:0;right:0;bottom:56px;text-align:center;font-size:9px;',
      'letter-spacing:.3em;opacity:.3;animation:dsh-blink 1.6s ease-in-out infinite}',
      '#dsh-boot .mute{position:absolute;right:30px;bottom:54px;font-size:9px;letter-spacing:.2em;',
      'opacity:.28;cursor:pointer;padding:4px 6px;transition:opacity .2s ease}',
      '#dsh-boot .mute:hover{opacity:.6}',
      '#dsh-boot .meta{position:absolute;left:30px;bottom:54px;font-size:9px;letter-spacing:.2em;opacity:.2}',
      '#dsh-boot.leaving{animation:dsh-out .42s ease-in forwards}',
      '@keyframes dsh-fade{from{opacity:0}to{opacity:1}}',
      '@keyframes dsh-out{0%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(1.02)}}',
      '@keyframes dsh-rule{from{transform:translate(-50%,-50%) scaleX(0)}to{transform:translate(-50%,-50%) scaleX(1)}}',
      '@keyframes dsh-in{from{opacity:0}to{opacity:1}}',
      '@keyframes dsh-ring{to{stroke-dashoffset:0}}',
      '@keyframes dsh-rise{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:translateY(0)}}',
      '@keyframes dsh-blink{0%,100%{opacity:.18}50%{opacity:.42}}',
    ].join('\n')
    let bootState
    let bootOutcome = 'not-called'
    let activatedAt = -1
    let audioCtx
    let audioBus

    function prefersReducedMotion() {
      try {
        return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
      } catch (error) {
        return false
      }
    }

    /** Lazily created Web Audio context; synthesized cues need no assets. */
    function sound() {
      if (state.bootSound !== true) return undefined
      try {
        const Ctor = window.AudioContext ?? window.webkitAudioContext
        if (Ctor === undefined) return undefined
        audioCtx = audioCtx ?? new Ctor()
        if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {})
        return audioCtx
      } catch (error) {
        return undefined
      }
    }

    /** Master bus with a synthesized plate reverb, built once per context. */
    function bus() {
      const ctx = sound()
      if (ctx === undefined) return undefined
      if (audioBus !== undefined && audioBus.ctx === ctx) return audioBus
      try {
        const master = ctx.createGain()
        master.gain.value = 0.85
        const dry = ctx.createGain()
        dry.gain.value = 0.8
        const wet = ctx.createGain()
        wet.gain.value = 0.32
        const length = Math.floor(ctx.sampleRate * 1.2)
        const impulse = ctx.createBuffer(2, length, ctx.sampleRate)
        for (let channel = 0; channel < 2; channel += 1) {
          const data = impulse.getChannelData(channel)
          for (let index = 0; index < length; index += 1) {
            data[index] = (Math.random() * 2 - 1) * Math.pow(1 - index / length, 3.4)
          }
        }
        const reverb = ctx.createConvolver()
        reverb.buffer = impulse
        dry.connect(master)
        reverb.connect(wet)
        wet.connect(master)
        master.connect(ctx.destination)
        audioBus = { ctx, dry, reverb }
        return audioBus
      } catch (error) {
        return undefined
      }
    }

    /** One oscillator voice: pitch glide, filter sweep, pan, reverb send. */
    function voice(options) {
      const b = bus()
      if (b === undefined) return
      const ctx = b.ctx
      try {
        const duration = options.duration ?? 0.2
        const now = ctx.currentTime + (options.delay ?? 0)
        const osc = ctx.createOscillator()
        osc.type = options.type ?? 'sawtooth'
        osc.frequency.setValueAtTime(options.from ?? 440, now)
        if (options.to !== undefined && options.to !== options.from) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(1, options.to), now + duration)
        }
        let tail = osc
        if (options.filterFrom !== undefined) {
          const filter = ctx.createBiquadFilter()
          filter.type = 'lowpass'
          filter.Q.value = options.q ?? 4
          filter.frequency.setValueAtTime(options.filterFrom, now)
          filter.frequency.exponentialRampToValueAtTime(Math.max(40, options.filterTo ?? options.filterFrom), now + duration)
          tail.connect(filter)
          tail = filter
        }
        const amp = ctx.createGain()
        amp.gain.setValueAtTime(0.0001, now)
        amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, options.gain ?? 0.02), now + (options.attack ?? 0.012))
        amp.gain.exponentialRampToValueAtTime(0.0001, now + duration)
        tail.connect(amp)
        const panner = ctx.createStereoPanner()
        panner.pan.value = options.pan ?? 0
        amp.connect(panner)
        panner.connect(b.dry)
        if ((options.send ?? 0.2) > 0) {
          const send = ctx.createGain()
          send.gain.value = options.send ?? 0.2
          panner.connect(send)
          send.connect(b.reverb)
        }
        osc.start(now)
        osc.stop(now + duration + 0.06)
      } catch (error) {
        // Sound is optional.
      }
    }

    /** Filtered noise burst: impacts, sweeps and data chatter. */
    function noiseBurst(options) {
      const b = bus()
      if (b === undefined) return
      const ctx = b.ctx
      try {
        const duration = options.duration ?? 0.2
        const now = ctx.currentTime + (options.delay ?? 0)
        const length = Math.max(1, Math.floor(ctx.sampleRate * duration))
        const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
        const data = buffer.getChannelData(0)
        for (let index = 0; index < length; index += 1) {
          data[index] = (Math.random() * 2 - 1) * Math.pow(1 - index / length, options.decay ?? 1.6)
        }
        const source = ctx.createBufferSource()
        source.buffer = buffer
        const filter = ctx.createBiquadFilter()
        filter.type = options.type ?? 'bandpass'
        filter.Q.value = options.q ?? 1.4
        filter.frequency.setValueAtTime(options.from ?? 1200, now)
        filter.frequency.exponentialRampToValueAtTime(Math.max(30, options.to ?? options.from ?? 1200), now + duration)
        const amp = ctx.createGain()
        amp.gain.setValueAtTime(Math.max(0.0002, options.gain ?? 0.05), now)
        amp.gain.exponentialRampToValueAtTime(0.0001, now + duration)
        source.connect(filter)
        filter.connect(amp)
        const panner = ctx.createStereoPanner()
        panner.pan.value = options.pan ?? 0
        amp.connect(panner)
        panner.connect(b.dry)
        if ((options.send ?? 0.25) > 0) {
          const send = ctx.createGain()
          send.gain.value = options.send ?? 0.25
          panner.connect(send)
          send.connect(b.reverb)
        }
        source.start(now)
      } catch (error) {
        // Sound is optional.
      }
    }

    /** Sci-fi cue palette: detuned riser, sub impact, data ticks, bell, sonar. */
    const sfx = {
      riser() {
        voice({ type: 'sawtooth', from: 108, to: 116, duration: 1.9, gain: 0.020, filterFrom: 180, filterTo: 3400, q: 7, pan: -0.25, send: 0.22, attack: 0.35 })
        voice({ type: 'sawtooth', from: 108.7, to: 117, duration: 1.9, gain: 0.017, filterFrom: 210, filterTo: 3900, q: 7, pan: 0.25, send: 0.22, attack: 0.35 })
        voice({ type: 'sine', from: 55, to: 51, duration: 2.1, gain: 0.050, send: 0.08, attack: 0.2 })
      },
      sub() {
        voice({ type: 'sine', from: 62, to: 38, duration: 0.55, gain: 0.085, send: 0.05, attack: 0.006 })
        noiseBurst({ duration: 0.18, gain: 0.020, from: 300, to: 90, q: 0.8, type: 'lowpass', send: 0.1 })
      },
      blip() {
        voice({ type: 'square', from: 1760, to: 1150, duration: 0.07, gain: 0.018, pan: -0.3, send: 0.15 })
      },
      tick(index) {
        noiseBurst({ duration: 0.04, gain: 0.022, from: 2600 + index * 800, to: 2200 + index * 800, q: 7, pan: index % 2 === 0 ? -0.35 : 0.35, send: 0.12 })
        voice({ type: 'square', from: 1300 + index * 160, duration: 0.03, gain: 0.008, pan: index % 2 === 0 ? -0.3 : 0.3, send: 0.1 })
      },
      impact() {
        noiseBurst({ duration: 0.55, gain: 0.055, from: 2400, to: 120, q: 0.9, type: 'lowpass', send: 0.3, decay: 2.2 })
        voice({ type: 'sine', from: 130, to: 32, duration: 0.75, gain: 0.090, send: 0.08, attack: 0.005 })
        voice({ type: 'triangle', from: 700, to: 180, duration: 0.25, gain: 0.020, send: 0.2 })
      },
      chime() {
        voice({ type: 'sine', from: 880, duration: 0.9, gain: 0.028, send: 0.55, attack: 0.004 })
        voice({ type: 'sine', from: 1320, duration: 0.75, gain: 0.020, send: 0.55, delay: 0.09, attack: 0.004 })
        voice({ type: 'triangle', from: 2637, duration: 0.4, gain: 0.010, send: 0.5, delay: 0.17, attack: 0.004 })
        noiseBurst({ duration: 0.06, gain: 0.012, from: 6000, to: 3000, q: 2, send: 0.4 })
      },
      sonar() {
        voice({ type: 'sine', from: 1180, to: 860, duration: 1.5, gain: 0.020, send: 0.7, attack: 0.005 })
        voice({ type: 'sine', from: 590, to: 430, duration: 1.2, gain: 0.012, send: 0.6, delay: 0.05, attack: 0.005 })
      },
      enter() {
        voice({ type: 'square', from: 620, to: 980, duration: 0.14, gain: 0.026, send: 0.2 })
        noiseBurst({ duration: 0.05, gain: 0.015, from: 3200, to: 1400, q: 1.6, send: 0.2 })
      },
    }

    function stopBoot() {
      if (bootState === undefined) return
      const current = bootState
      bootState = undefined
      for (const timer of current.timers) clearTimeout(timer)
      for (const timer of current.intervals) clearInterval(timer)
      try {
        window.removeEventListener('keydown', current.onKey, true)
      } catch (error) {
        // The window is going away.
      }
      current.overlay.remove()
      current.style.remove()
      showApplication()
    }

    /** Keep the application UI out of sight while the boot overlay plays. */
    function hideApplication() {
      try {
        const root = document.getElementById('root')
        if (root !== null) root.style.visibility = 'hidden'
      } catch (error) {
        // A missing root only means there is nothing to hide.
      }
    }

    /** Restore the application UI; safe to call more than once. */
    function showApplication() {
      try {
        const root = document.getElementById('root')
        if (root !== null) root.style.visibility = ''
      } catch (error) {
        // Nothing to restore.
      }
    }

    function playBoot(force) {
      if (state.boot !== true && force !== true) {
        bootOutcome = 'disabled'
        return
      }
      if (bootState !== undefined) {
        bootOutcome = 'already-running'
        return
      }
      if (force !== true && prefersReducedMotion() && state.bootForce !== true) {
        bootOutcome = 'reduced-motion'
        return
      }
      bootOutcome = `played:${Math.round(performance.now())}`

      const ns = 'http://www.w3.org/2000/svg'
      const element = (tag, className, text) => {
        const node = document.createElement(tag)
        if (className !== undefined) node.className = className
        if (text !== undefined) node.textContent = text
        return node
      }
      const circle = className => {
        const node = document.createElementNS(ns, 'circle')
        node.setAttribute('cx', '102')
        node.setAttribute('cy', '102')
        node.setAttribute('r', '100')
        node.setAttribute('class', className)
        return node
      }
      const overlay = document.createElement('div')
      overlay.id = 'dsh-boot'

      const svg = document.createElementNS(ns, 'svg')
      svg.setAttribute('viewBox', '0 0 204 204')
      svg.setAttribute('class', 'ring')
      svg.append(circle('track'), circle('arc'))

      const steps = element('div', 'steps')
      const stepNodes = BOOT_STEPS.map(label => {
        const node = element('div', 'step', label)
        steps.append(node)
        return node
      })
      const inside = element('div', 'inside')
      inside.append(element('div', 'cn', BOOT_CN), steps)
      const ringwrap = element('div', 'ringwrap')
      ringwrap.append(svg, inside)

      const welcome = element('div', 'welcome')
      welcome.append(
        element('div', 'w-to', 'WELCOME TO'),
        element('div', 'w-name', BOOT_EN),
        element('div', 'w-line'),
      )
      const stack = element('div', 'stack')
      stack.append(ringwrap, element('div', 'en', BOOT_EN), welcome)

      const hint = element('div', 'hint', 'CLICK OR ANY KEY TO SKIP')
      const mute = element('div', 'mute', state.bootSound === true ? 'SOUND ON' : 'SOUND OFF')
      overlay.append(
        element('div', 'rule'),
        element('div', 'spot'),
        stack,
        hint,
        mute,
        element('div', 'meta', 'DSH · VISUAL LAYER'),
      )

      const style = document.createElement('style')
      style.id = 'dsh-boot-style'
      style.textContent = BOOT_CSS

      const timers = []
      let finished = false
      const finish = () => {
        if (finished) return
        finished = true
        for (const timer of timers) clearTimeout(timer)
        window.removeEventListener('keydown', onKey, true)
        overlay.classList.add('leaving')
        sfx.enter()
        timers.push(setTimeout(stopBoot, 460))
      }
      const onKey = event => {
        event.preventDefault()
        finish()
      }
      const at = (delay, action) => {
        timers.push(setTimeout(action, delay))
      }

      overlay.addEventListener('pointermove', event => {
        overlay.style.setProperty('--mx', `${event.clientX}px`)
        overlay.style.setProperty('--my', `${event.clientY}px`)
      })
      ringwrap.addEventListener('pointerenter', () => overlay.classList.add('hot'))
      ringwrap.addEventListener('pointerleave', () => overlay.classList.remove('hot'))
      overlay.addEventListener('pointerdown', event => {
        event.preventDefault()
        finish()
      })
      mute.addEventListener('pointerdown', event => {
        event.stopPropagation()
        event.preventDefault()
        update({ bootSound: state.bootSound !== true })
        mute.textContent = state.bootSound === true ? 'SOUND ON' : 'SOUND OFF'
        if (state.bootSound === true) sfx.blip()
      })
      window.addEventListener('keydown', onKey, true)

      at(300, () => sfx.riser())
      at(360, () => sfx.sub())
      at(760, () => sfx.blip())
      at(1700, () => { stepNodes[0].classList.add('on'); sfx.tick(0) })
      at(2200, () => { stepNodes[1].classList.add('on'); sfx.tick(1) })
      at(2500, () => { overlay.classList.add('light'); sfx.impact() })
      at(3400, () => { stepNodes[2].classList.add('on'); sfx.tick(2) })
      at(3850, () => { overlay.classList.add('done'); sfx.chime() })
      at(4300, () => { overlay.classList.add('welcome-on'); hint.textContent = 'PRESS ANY KEY TO ENTER'; sfx.sonar() })
      at(6200, finish)

      bootState = { overlay, style, timers, intervals: [], onKey }
      hideApplication()
      setTimeout(showApplication, 9000)
      document.head.append(style)
      document.body.append(overlay)
      setTimeout(() => {
        try {
          const root = document.getElementById('root')
          report({
            stage: 'boot-finished',
            outcome: bootOutcome,
            rootVisibility: root === null ? 'no-root' : root.style.visibility,
            overlayPresent: document.getElementById('dsh-boot') !== null,
          })
        } catch (error) {
          // Diagnostics only.
        }
      }, 7000)
    }

    return {
      inject: ['slots', 'theme'],
      apply(ctx) {
        hostCtx = ctx
        activatedAt = Math.round(performance.now())
        try {
          const shell = typeof navigator !== 'undefined' && navigator.userAgent.includes('Electron') ? 'desktop' : 'web'
          console.info(`[wallpaper] v0.1.0 ready · ${shell} · ${Math.round(activatedAt)}ms`)
        } catch (error) {
          // Logging is optional.
        }
        report({ stage: 'apply-start' })
        restore()
        try {
          render()
        } catch (error) {
          errors.push(`render: ${String((error && error.message) || error)}`)
          console.error('[wallpaper] cannot render the wallpaper layer', error)
        }
        ctx.effect(() => () => teardown(), 'wallpaper: background layer')
        ctx.effect(() => () => stopBoot(), 'wallpaper: boot overlay')
        ctx.effect(() => {
          if (typeof ctx.on !== 'function') return undefined
          return ctx.on('theme/change', () => render())
        }, 'wallpaper: theme changes')
        try {
          ctx.slots.inject('plugins.bundle.config', () => {
            settingsInjected = true
            return ctx.slots.register({
              name: 'plugins.bundle.config',
              key: 'dsh-wallpaper',
            }, WallpaperSettings)
          })
        } catch (error) {
          errors.push(`settings: ${String((error && error.message) || error)}`)
          console.error('[wallpaper] cannot register the settings page', error)
        }
        setTimeout(() => report(diagnostics()), 800)
        playBoot()
      },
    }
    } catch (error) {
      report({ stage: 'factory-failed', stack: String((error && error.stack) || error) })
      return { inject: [], apply() {} }
    }
  },
})

const appState = {
  view: "intro",
};

const sceneState = {
  chapter: "home",
  filteredScenes: [],
  index: 0,
  autoGuide: false,
  timer: null,
  activeCardId: null,
  activeAnnotationId: null,
  wheelDelta: 0,
  gestureLockedUntil: 0,
  dragStartX: null,
};

const uiState = {
  viewMode: "first",
  overlay: null,
  overlayItemId: null,
};

const audioState = {
  enabled: false,
  player: null,
  activeTrack: null,
};

const chapterMusicMap = {
  home: "./assets/musics/Piano%20Instrumental%201.mp3",
  city: "./assets/musics/Piano%20Instrumental%202.mp3",
  nation: "./assets/musics/Piano%20Instrumental%203.mp3",
};

const $ = (selector) => document.querySelector(selector);

const appShell = $("#appShell");
const introView = $("#introView");
const narrativeView = $("#narrativeView");
const enterNarrative = $("#enterNarrative");
const backToIntro = $("#backToIntro");

const topbar = $("#topbar");
const sceneStage = $("#sceneStage");
const sceneVisual = $("#sceneVisual");
const sceneWash = $("#sceneVisual .scene-stage__wash");
const sceneChapter = $("#sceneChapter");
const sceneEra = $("#sceneEra");
const floatingAnnotations = $("#floatingAnnotations");
const gestureHint = $("#gestureHint");

const guideToggle = $("#guideToggle");
const viewToggle = $("#viewToggle");
const audioToggle = $("#audioToggle");

const chapterButtons = Array.from(document.querySelectorAll("[data-chapter]"));
const panelButtons = Array.from(document.querySelectorAll("[data-panel]"));

const overlayPanel = $("#overlayPanel");
const overlayBackdrop = $("#overlayBackdrop");
const overlayClose = $("#overlayClose");
const overlayLabel = $("#overlayLabel");
const overlayTitle = $("#overlayTitle");
const overlayList = $("#overlayList");
const overlayItemLabel = $("#overlayItemLabel");
const overlayItemTitle = $("#overlayItemTitle");
const overlayItemDescription = $("#overlayItemDescription");
const overlayTags = $("#overlayTags");
const overlayPoints = $("#overlayPoints");
const overlayVisual = $("#overlayVisual");

function createTag(text) {
  const tag = document.createElement("span");
  tag.className = "tag";
  tag.textContent = text;
  return tag;
}

function createListItem(text) {
  const li = document.createElement("li");
  li.textContent = text;
  return li;
}

function createStatCard(item) {
  const row = document.createElement("div");
  row.className = "overlay-visual__row";
  row.innerHTML = `<span>${item.label}</span><strong>${item.value}</strong>`;
  return row;
}

function clampIndex(index, length) {
  return (index + length) % length;
}

function getChapterScenes(chapter) {
  return window.storyScenes.filter((scene) => scene.chapter === chapter);
}

function getCurrentScene() {
  return sceneState.filteredScenes[sceneState.index];
}

function getActiveCard(scene) {
  return scene.cards.find((card) => card.id === sceneState.activeCardId) || scene.cards[0];
}

function dispatchSceneChange(scene) {
  window.dispatchEvent(
    new CustomEvent("narrative-scene-change", {
      detail: { ...scene, viewMode: uiState.viewMode },
    }),
  );
}

function dispatchViewChange() {
  window.dispatchEvent(
    new CustomEvent("narrative-view-change", {
      detail: { viewMode: uiState.viewMode },
    }),
  );
}

function dispatchSceneAdvance(direction, reason) {
  window.dispatchEvent(
    new CustomEvent("narrative-scene-advance", {
      detail: { direction, reason, sceneId: getCurrentScene()?.id },
    }),
  );
}

function setAppView(view) {
  appState.view = view;
  appShell.dataset.view = view;
  const introActive = view === "intro";
  introView.hidden = !introActive;
  narrativeView.hidden = introActive;
  if (introActive) {
    closeOverlay();
    toggleGuideMode(false);
  } else {
    queueHint();
    window.requestAnimationFrame(() => {
      window.dispatchEvent(new Event("resize"));
      dispatchViewChange();
    });
  }
}

function ensureAudioPlayer() {
  if (audioState.player) return audioState.player;
  const player = document.createElement("audio");
  player.preload = "auto";
  player.loop = true;
  player.volume = 0.42;
  player.setAttribute("aria-hidden", "true");
  player.style.display = "none";
  document.body.append(player);
  audioState.player = player;
  return player;
}

function syncMusicToChapter() {
  const track = chapterMusicMap[sceneState.chapter];
  if (!track) return;
  const player = ensureAudioPlayer();
  if (audioState.activeTrack === track) return;

  const shouldResume = audioState.enabled;
  audioState.activeTrack = track;
  player.src = track;

  if (shouldResume) {
    const playPromise = player.play();
    if (playPromise?.catch) {
      playPromise.catch(() => {
        audioState.enabled = false;
        audioToggle.textContent = "环境音";
        audioToggle.classList.remove("is-active");
      });
    }
  }
}

function queueHint() {
  gestureHint.classList.remove("is-visible");
  window.clearTimeout(queueHint.timer);
  queueHint.timer = window.setTimeout(() => {
    if (appState.view === "narrative") gestureHint.classList.add("is-visible");
  }, 260);
}

function hideHintSoon() {
  gestureHint.classList.remove("is-visible");
}

function canAdvance() {
  return Date.now() > sceneState.gestureLockedUntil;
}

function lockAdvance() {
  sceneState.gestureLockedUntil = Date.now() + 460;
  sceneState.wheelDelta = 0;
}

function updateViewControls() {
  const aerial = uiState.viewMode === "aerial";
  viewToggle.textContent = aerial ? "俯瞰视角" : "第一视角";
  viewToggle.classList.toggle("is-active", aerial);
  sceneVisual.classList.toggle("is-aerial", aerial);
  dispatchViewChange();
}

function annotationPayloadForScene(scene) {
  const activeCard = getActiveCard(scene);
  const annotations = [
    {
      id: `headline-${scene.id}`,
      type: "headline",
      title: scene.title,
      content: scene.summary,
      position: scene.headlinePosition,
      style: "headline",
      expandable: false,
      active: false,
    },
    {
      id: `caption-${scene.id}`,
      type: "caption",
      title: scene.era,
      content: scene.caption,
      position: scene.captionPosition,
      style: "caption",
      expandable: false,
      active: false,
    },
  ];

  scene.cards.forEach((card, index) => {
    annotations.push({
      id: card.id,
      type: card.type,
      title: card.title,
      content: card.content,
      position: card.anchor || scene.hotspots[index]?.anchor || scene.hotspots[index],
      style: card.style || "tag",
      expandable: true,
      active: card.id === activeCard.id && sceneState.activeAnnotationId === card.id,
      label: card.label || card.type,
    });
  });

  return annotations.filter((item) => item.position);
}

function renderFloatingAnnotations(scene) {
  floatingAnnotations.innerHTML = "";
  const annotations = annotationPayloadForScene(scene);

  annotations.forEach((item) => {
    const el = document.createElement(item.expandable ? "button" : "article");
    el.className = `annotation annotation--${item.style}${item.active ? " is-active" : ""}`;
    el.style.left = item.position.left;
    el.style.top = item.position.top;
    el.style.setProperty("--annotation-delay", item.position.delay || "0ms");
    el.style.setProperty("--annotation-shift-x", item.position.align === "right" ? "-100%" : "0%");
    if (item.position.width) el.style.width = item.position.width;
    if (item.position.align) el.dataset.align = item.position.align;
    if (item.position.translate) el.style.transform = item.position.translate;

    if (item.expandable) {
      el.type = "button";
      el.innerHTML = `
        <small>${item.label || item.type}</small>
        <strong>${item.title}</strong>
        <p>${item.content}</p>
      `;
      el.addEventListener("click", (event) => {
        event.stopPropagation();
        if (sceneState.activeAnnotationId === item.id) {
          sceneState.activeAnnotationId = null;
          sceneState.activeCardId = scene.cards[0]?.id || null;
        } else {
          sceneState.activeAnnotationId = item.id;
          sceneState.activeCardId = item.id;
        }
        renderActiveScene();
      });
    } else {
      el.innerHTML = `
        <small>${item.type === "caption" ? "旁白" : window.chapterMeta[scene.chapter].label}</small>
        <strong>${item.title}</strong>
        <p>${item.content}</p>
      `;
    }

    floatingAnnotations.append(el);
  });
}

function renderActiveScene() {
  const scene = getCurrentScene();
  if (!scene) return;
  sceneVisual.dataset.chapter = scene.chapter;
  sceneVisual.dataset.sceneId = scene.id;
  sceneWash.style.background = window.chapterMeta[scene.chapter].palette;
  sceneChapter.textContent = window.chapterMeta[scene.chapter].label;
  sceneEra.textContent = scene.era;
  renderFloatingAnnotations(scene);
  updateViewControls();
  dispatchSceneChange(scene);
  chapterButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.chapter === sceneState.chapter);
  });
}

function setChapter(chapter) {
  sceneState.chapter = chapter;
  sceneState.filteredScenes = getChapterScenes(chapter);
  sceneState.index = 0;
  sceneState.activeCardId = sceneState.filteredScenes[0]?.cards[0]?.id || null;
  sceneState.activeAnnotationId = null;
  syncMusicToChapter();
  renderActiveScene();
}

function advanceScene(direction = 1, reason = "programmatic") {
  if (!canAdvance()) return;
  const current = getCurrentScene();
  const globalIndex = window.storyScenes.findIndex((scene) => scene.id === current.id);
  const next = window.storyScenes[clampIndex(globalIndex + direction, window.storyScenes.length)];
  sceneState.chapter = next.chapter;
  sceneState.filteredScenes = getChapterScenes(next.chapter);
  sceneState.index = sceneState.filteredScenes.findIndex((scene) => scene.id === next.id);
  sceneState.activeCardId = next.cards[0]?.id || null;
  sceneState.activeAnnotationId = null;
  lockAdvance();
  hideHintSoon();
  renderActiveScene();
  dispatchSceneAdvance(direction, reason);
}

function toggleGuideMode(force) {
  const enabled = typeof force === "boolean" ? force : !sceneState.autoGuide;
  sceneState.autoGuide = enabled;
  guideToggle.textContent = enabled ? "停止导览" : "导览";
  guideToggle.classList.toggle("is-active", enabled);
  if (sceneState.timer) clearInterval(sceneState.timer);
  sceneState.timer = enabled ? window.setInterval(() => advanceScene(1, "auto-guide"), 5400) : null;
}

async function toggleAudio() {
  const player = ensureAudioPlayer();
  if (!player) {
    audioToggle.textContent = "环境音不可用";
    return;
  }
  syncMusicToChapter();
  if (!audioState.enabled) {
    try {
      await player.play();
      audioState.enabled = true;
      audioToggle.textContent = "环境音 开";
      audioToggle.classList.add("is-active");
    } catch {
      audioState.enabled = false;
      audioToggle.textContent = "环境音不可用";
      audioToggle.classList.remove("is-active");
    }
  } else {
    player.pause();
    audioState.enabled = false;
    audioToggle.textContent = "环境音";
    audioToggle.classList.remove("is-active");
  }
}

function toggleViewMode() {
  uiState.viewMode = uiState.viewMode === "first" ? "aerial" : "first";
  updateViewControls();
}

function buildOverlayData(panel) {
  if (panel === "scene") {
    return {
      label: "叙事画卷",
      title: "当前篇章目录",
      items: sceneState.filteredScenes.map((scene, index) => ({
        id: scene.id,
        label: `${index + 1}. ${scene.era}`,
        title: scene.title,
        description: scene.summary,
        tags: scene.tags,
        points: scene.details,
        visual: scene.stats,
      })),
    };
  }

  if (panel === "city") {
    return {
      label: "城篇风物",
      title: "余姚古镇节点",
      items: window.cityNodes.map((node) => ({
        id: node.id,
        label: node.category,
        title: node.title,
        description: node.description,
        tags: node.tags,
        points: node.highlights,
        visual: [],
      })),
    };
  }

  if (panel === "timeline") {
    return {
      label: "人生行迹",
      title: "王阳明生平路线",
      items: window.timelineEvents.map((event) => ({
        id: event.id,
        label: `${event.year} · ${event.location}`,
        title: event.title,
        description: event.description,
        tags: event.tags,
        points: [...event.works, ...event.thought],
        visual: event.meta,
      })),
    };
  }

  if (panel === "mind") {
    return {
      label: "阳明心学",
      title: "核心命题",
      items: window.mindNodes.map((node) => ({
        id: node.id,
        label: node.label,
        title: node.title,
        description: node.description,
        tags: [],
        points: node.points,
        visual: [],
      })),
    };
  }

  return {
    label: "知识系统",
    title: "专题信息",
    items: window.knowledgeModules.map((module) => ({
      id: module.id,
      label: module.category,
      title: module.title,
      description: module.description,
      tags: module.keywords,
      points: module.points,
      visual: module.vizItems.map((item) => ({ label: item.label, value: item.note })),
    })),
  };
}

function renderOverlayVisual(item) {
  overlayVisual.innerHTML = "";
  if (!item.visual?.length) {
    overlayVisual.classList.add("is-empty");
    overlayVisual.textContent = "当前条目以叙述信息为主。";
    return;
  }
  overlayVisual.classList.remove("is-empty");
  item.visual.forEach((entry) => overlayVisual.append(createStatCard(entry)));
}

function renderOverlay() {
  const data = buildOverlayData(uiState.overlay);
  const activeItem = data.items.find((item) => item.id === uiState.overlayItemId) || data.items[0];
  if (!activeItem) return;

  uiState.overlayItemId = activeItem.id;
  overlayLabel.textContent = data.label;
  overlayTitle.textContent = data.title;

  overlayList.innerHTML = "";
  data.items.forEach((item) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `overlay-list__item${item.id === activeItem.id ? " is-active" : ""}`;
    button.innerHTML = `<small>${item.label}</small><strong>${item.title}</strong>`;
    button.addEventListener("click", () => {
      uiState.overlayItemId = item.id;
      renderOverlay();
    });
    overlayList.append(button);
  });

  overlayItemLabel.textContent = activeItem.label;
  overlayItemTitle.textContent = activeItem.title;
  overlayItemDescription.textContent = activeItem.description;
  overlayTags.innerHTML = "";
  activeItem.tags.forEach((tag) => overlayTags.append(createTag(tag)));
  overlayPoints.innerHTML = "";
  activeItem.points.forEach((point) => overlayPoints.append(createListItem(point)));
  renderOverlayVisual(activeItem);
}

function openOverlay(panel) {
  uiState.overlay = panel;
  uiState.overlayItemId = null;
  overlayPanel.hidden = false;
  requestAnimationFrame(() => overlayPanel.classList.add("is-open"));
  panelButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.panel === panel);
  });
  renderOverlay();
}

function closeOverlay() {
  uiState.overlay = null;
  uiState.overlayItemId = null;
  overlayPanel.classList.remove("is-open");
  panelButtons.forEach((button) => button.classList.remove("is-active"));
  window.setTimeout(() => {
    if (!overlayPanel.classList.contains("is-open")) overlayPanel.hidden = true;
  }, 240);
}

function setupGestures() {
  sceneVisual.addEventListener("click", (event) => {
    if (event.target.closest(".annotation")) return;
    if (sceneState.activeAnnotationId) {
      sceneState.activeAnnotationId = null;
      renderActiveScene();
      return;
    }
    advanceScene(1, "background-click");
  });

  sceneVisual.addEventListener(
    "wheel",
    (event) => {
      if (!canAdvance()) return;
      event.preventDefault();
      sceneState.wheelDelta += event.deltaY;
      if (Math.abs(sceneState.wheelDelta) < 90) return;
      advanceScene(sceneState.wheelDelta > 0 ? 1 : -1, "wheel");
    },
    { passive: false },
  );

  sceneVisual.addEventListener("pointerdown", (event) => {
    if (event.target.closest(".annotation")) return;
    sceneState.dragStartX = event.clientX;
  });

  sceneVisual.addEventListener("pointerup", (event) => {
    if (sceneState.dragStartX == null) return;
    const deltaX = event.clientX - sceneState.dragStartX;
    sceneState.dragStartX = null;
    if (Math.abs(deltaX) < 72 || !canAdvance()) return;
    advanceScene(deltaX < 0 ? 1 : -1, "drag");
  });

  sceneVisual.addEventListener("pointerleave", () => {
    sceneState.dragStartX = null;
  });

  document.addEventListener("keydown", (event) => {
    if (uiState.overlay && event.key === "Escape") {
      closeOverlay();
      return;
    }
    if (sceneState.activeAnnotationId && event.key === "Escape") {
      sceneState.activeAnnotationId = null;
      renderActiveScene();
      return;
    }
    if (appState.view !== "narrative") return;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") advanceScene(1, "keyboard");
    if (event.key === "ArrowLeft" || event.key === "ArrowUp") advanceScene(-1, "keyboard");
  });
}

function setupReveal() {
  return null;
}

chapterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    closeOverlay();
    setChapter(button.dataset.chapter);
  });
});

panelButtons.forEach((button) => {
  button.addEventListener("click", () => {
    if (uiState.overlay === button.dataset.panel) {
      closeOverlay();
      return;
    }
    openOverlay(button.dataset.panel);
  });
});

guideToggle.addEventListener("click", () => toggleGuideMode());
viewToggle.addEventListener("click", () => toggleViewMode());
audioToggle.addEventListener("click", async () => toggleAudio());

overlayClose.addEventListener("click", closeOverlay);
overlayBackdrop.addEventListener("click", closeOverlay);

enterNarrative.addEventListener("click", () => {
  setAppView("narrative");
  setChapter(sceneState.chapter);
});

backToIntro.addEventListener("click", () => {
  setAppView("intro");
});

document.querySelector(".brand")?.addEventListener("click", (event) => {
  event.preventDefault();
  setAppView("intro");
});

setupGestures();
setupReveal();
setChapter("home");
setAppView("intro");

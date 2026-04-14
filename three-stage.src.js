import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

import houseInteriorSource from "./assets/models/house-interior.glb";
import houseSource from "./assets/models/house.glb";
import templeSource from "./assets/models/temple.glb";
import pagodaSource from "./assets/models/pagoda.glb";
import lanternSource from "./assets/models/red-lantern.glb";
import bookSource from "./assets/models/book.glb";
import tableSource from "./assets/models/table.glb";

const stageHost = document.getElementById("sceneVisual");

if (!stageHost) {
  console.warn("Three stage host not found.");
} else {
  const viewport = document.createElement("div");
  viewport.className = "scene-stage__viewport";

  const loadingBadge = document.createElement("div");
  loadingBadge.className = "scene-stage__loading";
  loadingBadge.textContent = "正在加载叙事画面...";

  stageHost.prepend(viewport);
  stageHost.append(loadingBadge);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = "scene-stage__canvas";
  viewport.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog("#120d0b", 9, 18);

  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 40);
  const loader = new GLTFLoader();
  const clock = new THREE.Clock();
  const tempBox = new THREE.Box3();
  const tempSize = new THREE.Vector3();
  const tempCenter = new THREE.Vector3();
  const modelCache = new Map();
  const textureCache = new Map();

  const stageState = {
    token: 0,
    viewMode: "first",
    activeConfig: null,
    activeRoot: null,
    fades: [],
    currentCamera: new THREE.Vector3(0.22, 2.02, 6.5),
    targetCamera: new THREE.Vector3(0.22, 2.02, 6.5),
    currentLookAt: new THREE.Vector3(0, 1.48, -0.12),
    targetLookAt: new THREE.Vector3(0, 1.48, -0.12),
    floorColorTarget: new THREE.Color("#251710"),
  };

  const ambient = new THREE.AmbientLight("#f0ddbf", 0.94);
  const hemisphere = new THREE.HemisphereLight("#f8ead1", "#241813", 1.08);
  hemisphere.position.set(0, 8, 0);
  const keyLight = new THREE.DirectionalLight("#ffd8a0", 1.48);
  keyLight.position.set(4.2, 6.6, 4.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -8;
  keyLight.shadow.camera.right = 8;
  keyLight.shadow.camera.top = 8;
  keyLight.shadow.camera.bottom = -8;
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 20;
  const rimLight = new THREE.DirectionalLight("#7a948b", 0.66);
  rimLight.position.set(-4.6, 4.1, -3.6);

  scene.add(ambient, hemisphere, keyLight, rimLight);

  const floorMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#281812"),
    roughness: 0.95,
    metalness: 0.04,
    transparent: true,
    opacity: 0.72,
  });
  floorMaterial.userData.baseOpacity = 0.72;

  const floor = new THREE.Mesh(new THREE.CircleGeometry(6.5, 72), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.06;
  floor.receiveShadow = true;
  scene.add(floor);

  const dustGeometry = new THREE.BufferGeometry();
  const dustCount = 120;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let index = 0; index < dustCount; index += 1) {
    dustPositions[index * 3] = (Math.random() - 0.5) * 8.4;
    dustPositions[index * 3 + 1] = Math.random() * 4 + 0.2;
    dustPositions[index * 3 + 2] = (Math.random() - 0.5) * 8.2;
  }
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
  const dustMaterial = new THREE.PointsMaterial({
    color: "#f3dfc0",
    size: 0.03,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
  });
  dustMaterial.userData.baseOpacity = 0.2;
  const dust = new THREE.Points(dustGeometry, dustMaterial);
  scene.add(dust);

  const modelSources = {
    houseInterior: houseInteriorSource,
    house: houseSource,
    temple: templeSource,
    pagoda: pagodaSource,
    lantern: lanternSource,
    book: bookSource,
    table: tableSource,
  };

  const modelMetrics = {
    houseInterior: 4.8,
    house: 3.4,
    temple: 4,
    pagoda: 3.2,
    lantern: 0.82,
    book: 0.64,
    table: 1.82,
  };

  const nationEventMap = {
    "capital-scene": "capital",
    "longchang-scene": "longchang",
    "south-ganzhou-scene": "south-ganzhou",
    "nanchang-scene": "nanchang",
    "guangxi-scene": "guangxi",
    "nanan-scene": "nanan",
  };

  function updateRendererSize() {
    const width = stageHost.clientWidth;
    const height = stageHost.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  const resizeObserver = new ResizeObserver(updateRendererSize);
  resizeObserver.observe(stageHost);
  window.addEventListener("resize", updateRendererSize);
  updateRendererSize();

  function showLoading(message) {
    loadingBadge.textContent = message;
    loadingBadge.classList.remove("is-hidden");
  }

  function hideLoading() {
    loadingBadge.classList.add("is-hidden");
  }

  function updateCredit() {
    return null;
  }

  function primeMaterial(material) {
    if (Array.isArray(material)) {
      material.forEach(primeMaterial);
      return;
    }
    material.transparent = true;
    if (material.userData.baseOpacity == null) material.userData.baseOpacity = material.opacity ?? 1;
    if ("envMapIntensity" in material) material.envMapIntensity = 0.76;
  }

  function applyOpacity(object, opacity) {
    object.traverse((node) => {
      if (!node.material) return;
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      materials.forEach((material) => {
        primeMaterial(material);
        material.opacity = (material.userData.baseOpacity ?? 1) * opacity;
        material.depthWrite = opacity > 0.18;
      });
    });
  }

  function normalizeTemplate(template, targetSize) {
    tempBox.setFromObject(template);
    tempBox.getSize(tempSize);
    const maxAxis = Math.max(tempSize.x, tempSize.y, tempSize.z) || 1;
    const scale = targetSize / maxAxis;
    template.scale.multiplyScalar(scale);
    template.updateMatrixWorld(true);
    tempBox.setFromObject(template);
    tempBox.getCenter(tempCenter);
    template.position.x -= tempCenter.x;
    template.position.z -= tempCenter.z;
    template.position.y -= tempBox.min.y;
    template.updateMatrixWorld(true);
  }

  async function loadModel(name) {
    if (modelCache.has(name)) return modelCache.get(name);
    const gltf = await loader.loadAsync(modelSources[name]);
    const template = gltf.scene;
    normalizeTemplate(template, modelMetrics[name]);
    template.traverse((node) => {
      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
        if (node.material) {
          node.material = Array.isArray(node.material)
            ? node.material.map((material) => material.clone())
            : node.material.clone();
          primeMaterial(node.material);
        }
      }
    });
    modelCache.set(name, template);
    return template;
  }

  async function cloneModel(name) {
    const template = await loadModel(name);
    const clone = template.clone(true);
    clone.traverse((node) => {
      if (!node.isMesh || !node.material) return;
      node.material = Array.isArray(node.material)
        ? node.material.map((material) => material.clone())
        : node.material.clone();
      primeMaterial(node.material);
      node.castShadow = true;
      node.receiveShadow = true;
    });
    return clone;
  }

  function createBackdropTexture(key, options) {
    if (textureCache.has(key)) return textureCache.get(key);
    const canvas = document.createElement("canvas");
    canvas.width = 1600;
    canvas.height = 980;
    const context = canvas.getContext("2d");

    const gradient = context.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, options.top);
    gradient.addColorStop(0.55, options.mid);
    gradient.addColorStop(1, options.bottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, canvas.width, canvas.height);

    const moon = context.createRadialGradient(1220, 180, 20, 1220, 180, 180);
    moon.addColorStop(0, "rgba(255,245,220,0.92)");
    moon.addColorStop(0.36, "rgba(230,208,166,0.46)");
    moon.addColorStop(1, "rgba(230,208,166,0)");
    context.fillStyle = moon;
    context.beginPath();
    context.arc(1220, 180, 180, 0, Math.PI * 2);
    context.fill();

    context.strokeStyle = "rgba(247,229,196,0.08)";
    context.lineWidth = 2;
    for (let x = 80; x < canvas.width; x += 120) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x - 40, canvas.height);
      context.stroke();
    }

    if (options.motif === "hall") {
      context.fillStyle = "rgba(248,230,196,0.08)";
      for (let i = 0; i < 10; i += 1) context.fillRect(180 + i * 120, 340, 54, 440);
    }

    if (options.motif === "courtyard" || options.motif === "street") {
      context.fillStyle = "rgba(240,228,196,0.06)";
      context.beginPath();
      context.moveTo(0, 680);
      context.bezierCurveTo(260, 520, 420, 600, 640, 520);
      context.bezierCurveTo(860, 450, 1120, 560, 1600, 460);
      context.lineTo(1600, 980);
      context.lineTo(0, 980);
      context.closePath();
      context.fill();
    }

    if (options.motif === "map") {
      context.strokeStyle = "rgba(244,231,205,0.16)";
      context.lineWidth = 4;
      context.setLineDash([18, 16]);
      context.beginPath();
      context.moveTo(280, 240);
      context.bezierCurveTo(480, 120, 780, 120, 1040, 260);
      context.bezierCurveTo(1180, 330, 1180, 640, 920, 760);
      context.bezierCurveTo(700, 860, 460, 820, 280, 700);
      context.bezierCurveTo(120, 590, 120, 360, 280, 240);
      context.stroke();
      context.setLineDash([]);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    textureCache.set(key, texture);
    return texture;
  }

  function createNationTexture(activeEventId) {
    const key = `nation-${activeEventId}`;
    if (textureCache.has(key)) return textureCache.get(key);
    const texture = createBackdropTexture(key, {
      top: "#5b3d2c",
      mid: "#36231c",
      bottom: "#17100d",
      motif: "map",
    });
    const canvas = texture.image;
    const context = canvas.getContext("2d");
    const points = window.timelineEvents.map((event) => ({
      ...event,
      drawX: 240 + (event.x / 760) * 1020,
      drawY: 180 + (event.y / 420) * 560,
    }));

    context.strokeStyle = "rgba(229,206,163,0.36)";
    context.lineWidth = 7;
    context.setLineDash([20, 16]);
    context.beginPath();
    points.forEach((point, index) => {
      if (index === 0) context.moveTo(point.drawX, point.drawY);
      else context.lineTo(point.drawX, point.drawY);
    });
    context.stroke();
    context.setLineDash([]);
    context.font = "28px 'Microsoft YaHei', sans-serif";
    context.textBaseline = "middle";

    points.forEach((point) => {
      const active = point.id === activeEventId;
      context.fillStyle = active ? "#f8ddb1" : "rgba(242,226,196,0.74)";
      context.beginPath();
      context.arc(point.drawX, point.drawY, active ? 14 : 10, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = active ? "rgba(255,245,226,0.9)" : "rgba(229,206,163,0.28)";
      context.lineWidth = active ? 4 : 2;
      context.stroke();
      if (active) {
        context.fillStyle = "rgba(252,235,206,0.94)";
        context.fillText(`${point.year} · ${point.location}`, point.drawX + 22, point.drawY - 24);
      }
    });
    texture.needsUpdate = true;
    return texture;
  }

  function createBackdrop(texture, opacity = 0.94) {
    const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity });
    material.userData.baseOpacity = opacity;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 6.2), material);
    mesh.position.set(0, 2.42, -5.1);
    mesh.rotation.x = -0.04;
    return mesh;
  }

  function createMistPlane({ color, opacity = 0.12, width = 8.8, height = 3.2, y = 2.02, z = -1.7 }) {
    const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
    material.userData.baseOpacity = opacity;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    mesh.position.set(0, y, z);
    return mesh;
  }

  function createPointGlow(position, color = "#f7c982", intensity = 0.8, distance = 2.8) {
    const light = new THREE.PointLight(color, intensity, distance, 2);
    light.position.copy(position);
    return light;
  }

  function createFigure({ robe = "#734b35", accent = "#ddc89c", elder = false, scale = 1 }) {
    const group = new THREE.Group();
    const robeMaterial = new THREE.MeshStandardMaterial({ color: robe, roughness: 0.88, metalness: 0.05 });
    robeMaterial.userData.baseOpacity = 1;
    const skinMaterial = new THREE.MeshStandardMaterial({ color: elder ? "#d3b18d" : "#dfc5a0", roughness: 0.92 });
    skinMaterial.userData.baseOpacity = 1;
    const sashMaterial = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.72, metalness: 0.04 });
    sashMaterial.userData.baseOpacity = 1;

    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.76, 4, 8), robeMaterial);
    body.scale.set(1.05, 1.1, 0.82);
    body.position.y = 0.78;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 24, 24), skinMaterial);
    head.position.y = elder ? 1.7 : 1.76;
    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 12, 24), sashMaterial);
    sash.rotation.x = Math.PI / 2;
    sash.position.y = 0.92;

    group.add(body, head, sash);
    group.scale.multiplyScalar(scale);
    if (elder) group.rotation.z = -0.05;
    group.traverse((node) => {
      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
      }
    });
    return group;
  }

  function createSignBoards() {
    const group = new THREE.Group();
    for (let index = 0; index < 3; index += 1) {
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.82, 0.06),
        new THREE.MeshStandardMaterial({ color: "#66412d", roughness: 0.88, metalness: 0.04 }),
      );
      board.material.userData.baseOpacity = 1;
      board.position.set(-2.2 + index * 2.1, 1.36 + (index % 2) * 0.16, 0.72 + index * 0.22);
      board.rotation.y = 0.08 - index * 0.05;
      board.castShadow = true;
      board.receiveShadow = true;
      group.add(board);
    }
    return group;
  }

  function getMeshTop(object) {
    tempBox.setFromObject(object);
    return tempBox.max.y;
  }

  function addSceneRoot(nextRoot) {
    const previousRoot = stageState.activeRoot;
    stageState.fades = stageState.fades.filter((item) => item.root !== previousRoot && item.root !== nextRoot);
    if (previousRoot) stageState.fades.push({ root: previousRoot, direction: -1, opacity: 1 });
    stageState.activeRoot = nextRoot;
    scene.add(nextRoot);
    applyOpacity(nextRoot, 0);
    stageState.fades.push({ root: nextRoot, direction: 1, opacity: 0 });
  }

  function setCameraFromConfig() {
    const preset = stageState.activeConfig?.[stageState.viewMode === "aerial" ? "aerial" : "first"] || stageState.activeConfig?.first;
    if (!preset) return;
    stageState.targetCamera.set(...preset.position);
    stageState.targetLookAt.set(...preset.lookAt);
  }

  function setLightPreset(chapter) {
    if (chapter === "city") {
      keyLight.color.set("#b7d7d5");
      hemisphere.color.set("#e4f0ed");
      rimLight.color.set("#8aa399");
      stageState.floorColorTarget.set("#18201d");
      scene.fog.color.set("#121615");
      return;
    }
    if (chapter === "nation") {
      keyLight.color.set("#f1bf84");
      hemisphere.color.set("#f2dfbf");
      rimLight.color.set("#93614f");
      stageState.floorColorTarget.set("#271611");
      scene.fog.color.set("#140d0b");
      return;
    }
    keyLight.color.set("#ffd9a7");
    hemisphere.color.set("#f4e3c4");
    rimLight.color.set("#7b948b");
    stageState.floorColorTarget.set("#281812");
    scene.fog.color.set("#120d0b");
  }

  async function buildHomeScene(variant) {
    const group = new THREE.Group();
    const backdrops = {
      gate: createBackdrop(createBackdropTexture("home-gate", { top: "#6a452f", mid: "#39251b", bottom: "#17110d", motif: "hall" })),
      study: createBackdrop(createBackdropTexture("home-study", { top: "#6d472f", mid: "#332119", bottom: "#16100d", motif: "hall" })),
      hall: createBackdrop(createBackdropTexture("home-hall", { top: "#704730", mid: "#36231a", bottom: "#16100d", motif: "hall" })),
      courtyard: createBackdrop(createBackdropTexture("home-courtyard", { top: "#5b4a39", mid: "#2d241c", bottom: "#14100d", motif: "courtyard" })),
      upper: createBackdrop(createBackdropTexture("home-upper", { top: "#66705a", mid: "#2b241d", bottom: "#15100d", motif: "courtyard" })),
      farewell: createBackdrop(createBackdropTexture("home-farewell", { top: "#5c4130", mid: "#2f221a", bottom: "#150f0d", motif: "hall" })),
    };
    group.add(backdrops[variant]);
    group.add(createMistPlane({ color: variant === "upper" ? "#d2e2c9" : "#f2d9ad", opacity: 0.12 }));

    const house = await cloneModel(variant === "study" || variant === "hall" ? "houseInterior" : "house");
    house.position.set(0, 0, -1);
    house.rotation.y = Math.PI;
    group.add(house);

    if (variant === "study" || variant === "hall" || variant === "upper") {
      const table = await cloneModel("table");
      table.position.set(variant === "upper" ? 0.8 : 0, 0, variant === "upper" ? 0.44 : 1.05);
      table.rotation.y = variant === "upper" ? -0.28 : Math.PI;
      group.add(table);
      const book = await cloneModel("book");
      book.position.set(table.position.x, getMeshTop(table) + 0.05, table.position.z + 0.04);
      book.rotation.y = variant === "upper" ? 0.26 : -0.22;
      group.add(book);
    }

    const lantern = await cloneModel("lantern");
    lantern.position.set(-1.86, 1.76, 0.24);
    group.add(lantern, createPointGlow(new THREE.Vector3(-1.7, 1.78, 0.32)));

    const figure = createFigure({
      robe: variant === "farewell" ? "#694433" : "#7a5037",
      accent: "#ddc89d",
      elder: variant === "farewell",
      scale: variant === "study" ? 0.78 : 0.92,
    });
    figure.position.set(variant === "study" ? 0 : -0.9, 0, variant === "study" ? 0.82 : 1.28);
    figure.rotation.y = variant === "study" ? 0.24 : 0.4;
    group.add(figure);

    return {
      group,
      first: {
        gate: [0.18, 1.98, 6.45],
        study: [0.16, 2.08, 5.95],
        hall: [0.06, 2.02, 6.14],
        courtyard: [0.16, 2, 6.5],
        upper: [0.82, 2.48, 5.86],
        farewell: [0.18, 1.98, 6.45],
      }[variant],
      aerial: {
        gate: [0.14, 4.98, 6.8],
        study: [0.2, 4.72, 6.44],
        hall: [0.08, 4.8, 6.58],
        courtyard: [0.2, 5.18, 6.7],
        upper: [0.2, 5.36, 6.3],
        farewell: [0.14, 4.98, 6.84],
      }[variant],
      lookAt: {
        gate: [0, 1.46, -0.52],
        study: [0, 1.52, 0.42],
        hall: [0, 1.56, -0.18],
        courtyard: [0.1, 1.44, -0.56],
        upper: [0.18, 1.62, -0.28],
        farewell: [0, 1.46, -0.52],
      }[variant],
      credit: "主视区背景已改为程序化渐变，不再使用图片底板。",
    };
  }

  async function buildCityScene(variant) {
    const group = new THREE.Group();
    const backdropKey = variant === "bridge" ? "city-bridge" : variant === "mountain" ? "city-mountain" : "city-street";
    const motif = variant === "bridge" ? "map" : "street";
    group.add(createBackdrop(createBackdropTexture(backdropKey, { top: "#536d67", mid: "#273130", bottom: "#12100d", motif })));
    group.add(createMistPlane({ color: "#d8ebe2", opacity: 0.1 }));
    group.add(createSignBoards());

    const baseModel = await cloneModel(variant === "book-shop" ? "houseInterior" : "house");
    baseModel.position.set(variant === "book-shop" ? 0.1 : -0.24, 0, -1);
    baseModel.rotation.y = Math.PI;
    group.add(baseModel);

    if (variant === "street" || variant === "tea-house" || variant === "restaurant") {
      const pagoda = await cloneModel(variant === "street" ? "pagoda" : "temple");
      pagoda.position.set(2.2, 0, -1.45);
      pagoda.rotation.y = -0.16;
      group.add(pagoda);
    }

    if (variant === "book-shop" || variant === "tea-house" || variant === "restaurant") {
      const table = await cloneModel("table");
      table.position.set(0.56, 0, 1.08);
      table.rotation.y = variant === "book-shop" ? Math.PI : -0.22;
      group.add(table);
      const book = await cloneModel("book");
      book.position.set(0.56, getMeshTop(table) + 0.05, 1.06);
      book.rotation.y = 0.22;
      group.add(book);
    }

    if (variant === "bridge" || variant === "mountain") {
      const temple = await cloneModel(variant === "bridge" ? "temple" : "pagoda");
      temple.position.set(variant === "bridge" ? 2.1 : 1.84, 0, variant === "bridge" ? -1.6 : -1.5);
      temple.rotation.y = -0.14;
      temple.scale.multiplyScalar(0.86);
      group.add(temple);
    }

    const lantern = await cloneModel("lantern");
    lantern.position.set(-1.88, 1.74, 0.3);
    group.add(lantern, createPointGlow(new THREE.Vector3(-1.72, 1.75, 0.42), "#f5c67c", 0.76));

    if (variant !== "street" && variant !== "bridge" && variant !== "mountain") {
      const figure = createFigure({ robe: "#6e4937", accent: "#dcc59a", scale: 0.8 });
      figure.position.set(-0.2, 0, 1.32);
      figure.rotation.y = 0.5;
      group.add(figure);
    }

    return {
      group,
      first: {
        street: [0.22, 1.98, 6.46],
        "book-shop": [0.34, 2.08, 6.02],
        "tea-house": [0.22, 2.02, 6.16],
        restaurant: [0.18, 2.04, 6.22],
        bridge: [0.16, 1.98, 6.58],
        mountain: [0.12, 2.06, 6.44],
      }[variant],
      aerial: {
        street: [0.22, 5.18, 6.66],
        "book-shop": [0.3, 4.82, 6.36],
        "tea-house": [0.22, 5.02, 6.46],
        restaurant: [0.18, 5.02, 6.58],
        bridge: [0.12, 5.1, 6.82],
        mountain: [0.22, 5.42, 6.48],
      }[variant],
      lookAt: {
        street: [0.1, 1.48, -0.56],
        "book-shop": [0.16, 1.46, 0.22],
        "tea-house": [0.1, 1.42, 0],
        restaurant: [0.1, 1.44, 0.02],
        bridge: [0.08, 1.38, -0.88],
        mountain: [0, 1.5, -0.9],
      }[variant],
      credit: "城篇背景使用程序化街巷与山水渐变纹样。",
    };
  }

  async function buildNationScene(sceneId) {
    const eventId = nationEventMap[sceneId] || "capital";
    const group = new THREE.Group();
    group.add(createBackdrop(createNationTexture(eventId)));
    group.add(createMistPlane({ color: "#ead0a4", opacity: 0.1 }));

    const pagoda = await cloneModel("pagoda");
    pagoda.position.set(-2.2, 0, -1.2);
    pagoda.rotation.y = 0.22;
    group.add(pagoda);

    const temple = await cloneModel("temple");
    temple.position.set(2.05, 0, -1.5);
    temple.rotation.y = -0.16;
    temple.scale.multiplyScalar(0.82);
    group.add(temple);

    const table = await cloneModel("table");
    table.position.set(0.2, 0, 1.06);
    table.rotation.y = -0.16;
    group.add(table);

    const book = await cloneModel("book");
    book.position.set(0.24, getMeshTop(table) + 0.05, 1.02);
    book.rotation.y = -0.2;
    group.add(book);

    const lantern = await cloneModel("lantern");
    lantern.position.set(-1.34, 1.72, 0.28);
    group.add(lantern, createPointGlow(new THREE.Vector3(-1.18, 1.72, 0.42), "#f4c478", 0.78));

    return {
      group,
      first: [0.22, 2.04, 6.48],
      aerial: [0.16, 5.24, 6.78],
      lookAt: [0.14, 1.54, -0.4],
      credit: "国篇背景使用程序化生平地图与路线高亮。",
    };
  }

  async function buildScene(detail) {
    if (detail.chapter === "home") {
      const variantMap = {
        "gate-father": "gate",
        "study-room": "study",
        "main-hall": "hall",
        courtyard: "courtyard",
        "ruiyun-upper": "upper",
        farewell: "farewell",
      };
      return buildHomeScene(variantMap[detail.id]);
    }

    if (detail.chapter === "city") {
      return buildCityScene(detail.id);
    }

    return buildNationScene(detail.id);
  }

  async function mountScene(detail) {
    const token = ++stageState.token;
    setLightPreset(detail.chapter);
    showLoading(`正在切换到「${detail.title}」...`);
    try {
      const config = await buildScene(detail);
      if (token !== stageState.token) return;
      stageState.activeConfig = {
        first: { position: config.first, lookAt: config.lookAt },
        aerial: { position: config.aerial, lookAt: config.lookAt },
      };
      addSceneRoot(config.group);
      updateCredit(config.credit);
      setCameraFromConfig();
      hideLoading();
    } catch (error) {
      console.error(error);
      if (token !== stageState.token) return;
      updateCredit("场景加载失败，已保留默认视觉层。");
      showLoading("场景加载失败，已保留默认视觉层。");
    }
  }

  function updateFades(delta) {
    stageState.fades = stageState.fades.filter((item) => {
      item.opacity += item.direction * delta * 2.1;
      item.opacity = THREE.MathUtils.clamp(item.opacity, 0, 1);
      applyOpacity(item.root, item.opacity);
      if (item.direction < 0 && item.opacity <= 0) {
        scene.remove(item.root);
        return false;
      }
      return item.direction > 0 ? item.opacity < 1 : true;
    });
  }

  function tick() {
    const delta = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;
    stageState.currentCamera.lerp(stageState.targetCamera, 0.08);
    stageState.currentLookAt.lerp(stageState.targetLookAt, 0.08);
    camera.position.copy(stageState.currentCamera);
    camera.position.y += Math.sin(elapsed * 0.42) * 0.024;
    camera.lookAt(stageState.currentLookAt);
    floor.material.color.lerp(stageState.floorColorTarget, 0.06);
    dust.rotation.y = elapsed * 0.03;
    dust.position.y = Math.sin(elapsed * 0.16) * 0.06;
    if (stageState.activeRoot) {
      stageState.activeRoot.position.y = Math.sin(elapsed * 0.54) * 0.018;
      stageState.activeRoot.rotation.y = Math.sin(elapsed * 0.18) * 0.008;
    }
    updateFades(delta);
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }

  window.addEventListener("narrative-scene-change", (event) => {
    void mountScene(event.detail);
  });

  window.addEventListener("narrative-view-change", (event) => {
    stageState.viewMode = event.detail.viewMode || "first";
    setCameraFromConfig();
  });

  if (window.storyScenes?.[0]) void mountScene({ ...window.storyScenes[0], viewMode: "first" });
  else hideLoading();

  tick();
}

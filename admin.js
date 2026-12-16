
let token = "";
let settings = {};

const $ = selector => document.querySelector(selector);

const defaults = {
  store_name: "Ichiban Sushi Maki",
  slogan: "El sabor de compartir",
  description: "Descubre nuestros rolls favoritos y preparaciones especiales.",
  logo: "",
  mobile_logo: "",
  hero_image: "",
  hero_images: "[]",
  whatsapp: "56900000000",
  color_primary: "#b51f2b",
  color_background: "#171717",
  color_cream: "#f3eee5",
  color_gold: "#c9a45c"
};

const defaultTypography = {
  desktop: {
    portada: 21, seccion: 18, producto: 25,
    descripcion: 17, precio: 22, botones: 15,
    menu: 16, categorias: 15, footer: 15,
    font: "DM Sans", weight: "400",
    spacing: "0", lineheight: "1.6"
  },
  mobile: {
    portada: 19, seccion: 17, producto: 23,
    descripcion: 17, precio: 21, botones: 14,
    menu: 16, categorias: 15, footer: 15,
    font: "DM Sans", weight: "400",
    spacing: "0", lineheight: "1.6"
  }
};

const commercialCategories = [
  "Rolls Signature",
  "Rolls clásicos",
  "Street Food",
  "Promociones Ichiban",
  "Entradas & para compartir",
  "Gohan",
  "Tortas Ichiban",
  "Bebidas",
  "Salsas y extras"
];
const productTypes = [
  ["roll", "Roll"],
  ["promotion", "Promoción"],
  ["handroll", "Handroll"],
  ["dish", "Plato / Gohan / Bowl / Sushi Burger"],
  ["side", "Acompañamiento"],
  ["beverage", "Bebida"],
  ["sauce", "Salsa"],
  ["extra", "Extra"],
  ["other", "Otro"]
];

let currentTypography = JSON.parse(JSON.stringify(defaultTypography));
let products = [];
let orders = [];

const orderStatuses = [
  ["pendiente", "Pendiente"],
  ["confirmado", "Confirmado"],
  ["preparando", "Preparando"],
  ["listo", "Listo"],
  ["entregado", "Entregado"],
  ["cancelado", "Cancelado"]
];

async function api(path, options = {}) {
  const headers = {
    Authorization: "Bearer " + token,
    ...(options.body instanceof FormData
      ? {}
      : options.body
        ? { "Content-Type": "application/json" }
        : {}),
    ...options.headers
  };

  return fetch(path, { ...options, headers });
}

// CONFIGURACIÓN DE LOS NUEVOS CAMPOS DEL CATÁLOGO

function ensureProductFields() {
  const form = $("#productForm");
  if (!form || form.elements.product_type) return;

  const categoryField = form.elements.category;

  if (categoryField) {
    const categorySelect = document.createElement("select");
    categorySelect.name = "category";
    categorySelect.required = true;
    categorySelect.innerHTML =
      '<option value="">Seleccionar categoría comercial</option>' +
      commercialCategories.map(category =>
        `<option value="${escapeHTML(category)}">${escapeHTML(category)}</option>`
      ).join("");

    categoryField.replaceWith(categorySelect);
  }

  const typeField = document.createElement("div");
  typeField.className = "product-rules-fields";
  typeField.innerHTML = `
    <label for="productType">
      Tipo interno de producto
    </label>

 
    <select name="product_type" id="productType" required>
      ${productTypes.map(([value, label]) =>
        `<option value="${value}">${label}</option>`
      ).join("")}
    </select>

    <label id="customRollProductLabel" style="display:none;margin:12px 0;">
      <input
        type="checkbox"
        id="customRollProduct"
        name="custom_roll"
      >
      Producto personalizable: Arma tu Roll clásico
    </label>


        <div id="productRules" class="product-rules-box">
      <label for="rollsCount">Cantidad de rolls que incluye</label>
      <input
        type="number"
        id="rollsCount"
        min="1"
        max="100"
        value="1"
      >
      <p id="productRulesHelp">
        Las reglas de salsas y palitos se aplicarán según el tipo de producto.
      </p>
    </div>

    <div id="handrollProductOptions" class="product-rules-box" style="display:none;">
      <h4>Personalización del Handroll</h4>

      <label>Vegetales disponibles</label>
      <p>Agrega, modifica o desactiva los vegetales que podrá elegir el cliente.</p>

      <div id="productHandrollVegetables"></div>

      <button
        type="button"
        class="btn btn-outline"
        id="addProductHandrollVegetable"
      >
        + Agregar vegetal
      </button>

      <hr>

      <h4>Queso crema</h4>
      <label>
        <input type="checkbox" id="productHandrollCheese">
        Permitir elegir con o sin queso crema
      </label>

      <h4>Nori</h4>
      <label>
        <input type="checkbox" id="productHandrollNori">
        Permitir elegir con o sin nori
      </label>
    </div>
  `;

  const typeSection = $("#productTypeSection");
  if (typeSection) {
    typeSection.replaceChildren(typeField);
  } else {
    form.appendChild(typeField);
  }

  $("#productType").addEventListener("change", updateProductRules);
  updateProductRules();
}

function updateProductRules() {
  const type = $("#productType")?.value || "other";
  const rules = $("#productRules");
  const count = $("#rollsCount");
  const help = $("#productRulesHelp");
const customRollLabel = $("#customRollProductLabel");
    const handrollOptions = $("#handrollProductOptions");

  if (handrollOptions) {
    handrollOptions.style.display =
      type === "handroll" ? "block" : "none";
  }

if (customRollLabel) {
  customRollLabel.style.display = type === "roll" ? "block" : "none";
}
  if (!rules || !count || !help) return;

  if (type === "promotion") {
    rules.style.display = "block";
    count.disabled = false;
    help.textContent =
      "Promoción: rellenos y envolturas fijos. Vegetal elegible por roll: cebollín, pimentón, palta o sin vegetal. Una salsa de cortesía por roll y un par de palitos por roll, con máximo 6 pares por pedido.";
  } else if (type === "roll") {
    rules.style.display = "block";
    count.value = "1";
    count.disabled = true;
    help.textContent =
      "Roll: una salsa de cortesía y un par de palitos. Máximo 6 pares de palitos por pedido.";
  } else if (type === "handroll") {
    rules.style.display = "none";
    help.textContent =
      "Handroll: una salsa de cortesía por unidad. No incluye palitos.";
  } else if (type === "dish") {
    rules.style.display = "none";
    help.textContent =
      "Gohan, Bowl, Plato o Sushi Burger: exactamente 2 salsas de cortesía por unidad. No incluye palitos.";
  } else {
    rules.style.display = "none";
    help.textContent =
      "Este tipo de producto no incluye salsas ni palitos de cortesía automáticamente.";
  }
}

function buildProductOptions(type, rollsCount) {
  if (type === "promotion") {
    return {
      rolls_count: rollsCount,
      fillings_fixed: true,
      wrap_fixed: true,
      vegetable_choice: true,
      vegetable_options: [
        "Cebollín",
        "Pimentón",
        "Palta",
        "Sin vegetal"
      ],
      complimentary_sauces_per_roll: 1,
      chopsticks_per_roll: 1,
      chopsticks_order_limit: 6
    };
  }

  if (type === "roll") {
    return {
      rolls_count: 1,
      complimentary_sauces_per_roll: 1,
      chopsticks_per_roll: 1,
      chopsticks_order_limit: 6
    };
  }

  if (type === "handroll") {
    return {
      complimentary_sauces_per_unit: 1,
      chopsticks_per_unit: 0
    };
  }

  if (type === "dish") {
    return {
      complimentary_sauces_per_unit: 2,
      chopsticks_per_unit: 0
    };
  }

  return {
    complimentary_sauces_per_unit: 0,
    chopsticks_per_unit: 0
  };
}
function renderProductHandrollVegetables(vegetables = []) {
  const container = $("#productHandrollVegetables");
  if (!container) return;

  container.innerHTML = vegetables.map(item => `
    <div class="gohan-admin-row">
      <input
        type="text"
        class="product-handroll-vegetable-name"
        value="${escapeHandrollOption(item.name)}"
        placeholder="Nombre de vegetal"
      >

      <label>
        <input
          type="checkbox"
          class="product-handroll-vegetable-active"
          ${item.active !== false ? "checked" : ""}
        >
        Activo
      </label>

      <button
        type="button"
        class="btn btn-outline product-handroll-remove-vegetable"
      >
        Eliminar
      </button>
    </div>
  `).join("");
}

function readProductHandrollVegetables() {
  const container = $("#productHandrollVegetables");
  if (!container) return [];

  return [...container.querySelectorAll(".gohan-admin-row")]
    .map(row => ({
      name: row.querySelector(".product-handroll-vegetable-name")?.value.trim() || "",
      active: row.querySelector(".product-handroll-vegetable-active")?.checked ?? false
    }))
    .filter(item => item.name !== "");
}

document.addEventListener("click", event => {
  if (event.target.closest("#addProductHandrollVegetable")) {
    const vegetables = readProductHandrollVegetables();
    vegetables.push({ name: "", active: true });
    renderProductHandrollVegetables(vegetables);
  }

  if (event.target.closest(".product-handroll-remove-vegetable")) {
    event.target.closest(".gohan-admin-row")?.remove();
  }
});
function parseOptions(value) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value;
  }

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? parsed
        : {};
    } catch {
      return {};
    }
  }

  return {};
}

async function uploadImage(file) {
  if (!file) return "";

  const form = new FormData();
  form.append("file", file);

  const response = await api("/api/upload", {
    method: "POST",
    body: form
  });

  const detail = await response.text();
  let data = {};

  try {
    data = JSON.parse(detail);
  } catch {
    data = {};
  }

  if (!response.ok) {
    throw new Error(
      `Error ${response.status}: ${
        data.error || data.message || detail || "Error al subir imagen"
      }`
    );
  }

  if (!data.url) {
    throw new Error("El servidor no devolvió la dirección de la imagen.");
  }

  return data.url;
}

function previewFile(inputId, previewId) {
  const input = $("#" + inputId);
  const preview = $("#" + previewId);

  if (!input || !preview) return;

  input.addEventListener("change", () => {
    const file = input.files[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert("La imagen supera el límite de 5 MB.");
      input.value = "";
      return;
    }

    preview.src = URL.createObjectURL(file);
    preview.style.display = "block";
  });
}

function parseTypography(value) {
  let saved = {};

  try {
    saved = typeof value === "string"
      ? JSON.parse(value || "{}")
      : (value || {});
  } catch {
    saved = {};
  }

  const result = {
    desktop: { ...defaultTypography.desktop },
    mobile: { ...defaultTypography.mobile }
  };

  ["desktop", "mobile"].forEach(device => {
    Object.keys(result[device]).forEach(key => {
      if (saved[device]?.[key] !== undefined) {
        result[device][key] = saved[device][key];
      }
    });
  });

  return result;
}

function fillTypography(value) {
  currentTypography = parseTypography(value);

  const form = $("#typographyForm");
  if (!form) return;

  ["desktop", "mobile"].forEach(device => {
    Object.entries(currentTypography[device]).forEach(([key, value]) => {
      const field = form.elements[`${device}_${key}`];
      if (field) field.value = value;
    });
  });
}

function readTypography() {
  const form = $("#typographyForm");
  const result = { desktop: {}, mobile: {} };

  ["desktop", "mobile"].forEach(device => {
    Object.keys(defaultTypography[device]).forEach(key => {
      const field = form.elements[`${device}_${key}`];

      if (!field) {
        result[device][key] = defaultTypography[device][key];
        return;
      }

      if (["font", "weight", "spacing", "lineheight"].includes(key)) {
        result[device][key] = field.value;
        return;
      }

      const minimum = Number(field.min);
      const maximum = Number(field.max);
      let value = Number.parseInt(field.value, 10);

      if (!Number.isFinite(value)) {
        value = defaultTypography[device][key];
      }

      value = Math.max(minimum, Math.min(maximum, value));
      field.value = value;
      result[device][key] = value;
    });
  });

  return result;
}

function fillSettings(data) {
  settings = { ...defaults, ...data };
gohanConfig = normalizeGohanConfig(settings.gohan_config);
renderGohanConfig();
  customRollConfig = normalizeCustomRollConfig(settings.custom_roll_config);
renderCustomRollConfig();
  const form = $("#settingsForm");

  Object.entries(settings).forEach(([key, value]) => {
    if (form.elements[key]) {
      form.elements[key].value = value ?? "";
    }
  });

  [
    ["logo", "logoPreview"],
    ["mobile_logo", "mobileLogoPreview"]
  ].forEach(([key, previewId]) => {
    const preview = $("#" + previewId);
    if (!preview) return;

    if (settings[key]) {
      preview.src = settings[key];
      preview.style.display = "block";
    } else {
      preview.style.display = "none";
    }
  });

  let heroImages = [];
  try { heroImages = Array.isArray(settings.hero_images) ? settings.hero_images : JSON.parse(settings.hero_images || "[]"); }
  catch { heroImages = []; }
  if (!heroImages.length && settings.hero_image) heroImages = [settings.hero_image];
  for (let i = 1; i <= 4; i++) {
    const preview = $("#heroPreview" + i);
    if (!preview) continue;
    const src = heroImages[i - 1] || "";
    preview.src = src;
    preview.style.display = src ? "block" : "none";
  }
  fillTypography(settings.typography);
  const op = settings.store_operation || {};
  if ($("#storeHoursEnabled")) $("#storeHoursEnabled").checked = op.hours_enabled !== false && op.hours_enabled !== 0 && op.hours_enabled !== "0" && op.hours_enabled !== "false";
  if ($("#storeManualClosed")) $("#storeManualClosed").checked = op.manual_closed === true || op.manual_closed === 1 || op.manual_closed === "1";
  if ($("#storeClosedMessage")) $("#storeClosedMessage").value = op.closed_message || "En estos momentos tenemos cerrado. Pronto volveremos a nuestro horario habitual.";
}

async function loadSettings() {
  const response = await api("/api/settings");

  if (!response.ok) {
    throw new Error(
      `Error ${response.status}: ${await response.text()}`
    );
  }

  const data = await response.json();

  fillSettings(data);

  weeklyPromos = normalizeWeeklyPromos(data.weekly_promos);
  renderWeeklyPromosAdmin();
}

// INGRESO AL PANEL
// PROMOCIONES SEMANALES ICHIBAN

let weeklyPromos = [];

const weeklyPromoDays = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado"
];

function normalizeWeeklyPromos(data) {
  try {
    const parsed = typeof data === "string"
      ? JSON.parse(data)
      : data;

    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
async function saveWeeklyPromos(updatedPromos) {
  const response = await api("/api/settings", {
    method: "PUT",
    body: JSON.stringify({
      ...settings,
      weekly_promos: JSON.stringify(updatedPromos)
    })
  });

  if (!response.ok) {
    throw new Error(await response.text());
  }

  weeklyPromos = updatedPromos;
  settings.weekly_promos = JSON.stringify(weeklyPromos);

  renderWeeklyPromosAdmin();
}


function escapeSimpleOption(value) {
  return String(value || "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function renderSimpleOfferOptions(config = {}) {
  const container = $("#weeklyPromoComponents");
  if (!container) return;

  const defaultProteins = [
    { name: "Pollo", active: true },
    { name: "Camarón", active: true },
    { name: "Kanikama", active: true }
  ];

  const defaultVegetables = [
    { name: "Cebollín", active: true },
    { name: "Palta", active: true },
    { name: "Pimentón", active: true }
  ];

  const proteins = config.proteins === undefined
    ? defaultProteins
    : config.proteins;

  const vegetables = config.vegetables === undefined
    ? defaultVegetables
    : config.vegetables;

  const proteinContainer = container.querySelector("#simpleProteins");
  const vegetableContainer = container.querySelector("#simpleVegetables");

  if (!proteinContainer || !vegetableContainer) return;

  proteinContainer.innerHTML = proteins.map((item, index) => `
    <div class="gohan-admin-row">
      <input
        type="text"
        class="simple-protein-name"
        value="${escapeSimpleOption(item.name)}"
        placeholder="Nombre de proteína"
      >

      <label>
        <input
          type="checkbox"
          class="simple-protein-active"
          ${item.active !== false ? "checked" : ""}
        >
        Activo
      </label>

      <button
        type="button"
        class="btn btn-outline simple-remove-protein"
        data-index="${index}"
      >
        Eliminar
      </button>
    </div>
  `).join("");

  vegetableContainer.innerHTML = vegetables.map((item, index) => `
    <div class="gohan-admin-row">
      <input
        type="text"
        class="simple-vegetable-name"
        value="${escapeSimpleOption(item.name)}"
        placeholder="Nombre de vegetal"
      >

      <label>
        <input
          type="checkbox"
          class="simple-vegetable-active"
          ${item.active !== false ? "checked" : ""}
        >
        Activo
      </label>

      <button
        type="button"
        class="btn btn-outline simple-remove-vegetable"
        data-index="${index}"
      >
        Eliminar
      </button>
    </div>
  `).join("");

  const cheese = container.querySelector('[name="simple_cheese"]');
  const nori = container.querySelector('[name="simple_nori"]');

  if (cheese) cheese.checked = config.cheese ?? false;
  if (nori) nori.checked = config.nori ?? false;
}

function readSimpleOfferOptions() {
  const container = $("#weeklyPromoComponents");

  if (!container) {
    return {
      proteins: [],
      vegetables: [],
      cheese: false,
      nori: false
    };
  }

  const proteins = [...container.querySelectorAll(".simple-protein-name")]
    .map((input, index) => ({
      name: input.value.trim(),
      active: container.querySelectorAll(".simple-protein-active")[index]?.checked ?? false
    }))
    .filter(item => item.name !== "");

  const vegetables = [...container.querySelectorAll(".simple-vegetable-name")]
    .map((input, index) => ({
      name: input.value.trim(),
      active: container.querySelectorAll(".simple-vegetable-active")[index]?.checked ?? false
    }))
    .filter(item => item.name !== "");

  return {
    proteins,
    vegetables,
    cheese: container.querySelector('[name="simple_cheese"]')?.checked ?? false,
    nori: container.querySelector('[name="simple_nori"]')?.checked ?? false
  };
}

document.addEventListener("click", event => {
  const addProtein = event.target.closest("#addSimpleProtein");
  const addVegetable = event.target.closest("#addSimpleVegetable");
  const removeProtein = event.target.closest(".simple-remove-protein");
  const removeVegetable = event.target.closest(".simple-remove-vegetable");

  if (addProtein) {
    const config = readSimpleOfferOptions();
    config.proteins.push({ name: "", active: true });
    renderSimpleOfferOptions(config);
  }

  if (addVegetable) {
    const config = readSimpleOfferOptions();
    config.vegetables.push({ name: "", active: true });
    renderSimpleOfferOptions(config);
  }

  if (removeProtein) {
    const config = readSimpleOfferOptions();
    config.proteins.splice(Number(removeProtein.dataset.index), 1);
    renderSimpleOfferOptions(config);
  }

  if (removeVegetable) {
    const config = readSimpleOfferOptions();
    config.vegetables.splice(Number(removeVegetable.dataset.index), 1);
    renderSimpleOfferOptions(config);
  }
});

function escapeHandrollOption(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function renderHandrollOfferOptions(config = {}) {
  const defaultProteins = [
    "Pollo",
    "Camarón",
    "Kanikama"
  ];

  const defaultVegetables = [
    "Cebollín",
    "Palta",
    "Pimentón",
    "Sin vegetal"
  ];

  const normalize = (items, defaults) => {
    const source = items === undefined ? defaults : items;

    return (Array.isArray(source) ? source : [])
      .map(item => {
        if (typeof item === "string") {
          return { name: item, active: true };
        }

        return {
          name: String(item?.name ?? ""),
          active: item?.active !== false
        };
      })
      .filter(item => item.name.trim() !== "");
  };

  const proteins = normalize(config.proteins, defaultProteins);
  const vegetables = normalize(config.vegetables, defaultVegetables);

  const proteinContainer = document.getElementById("handrollProteins");
  const vegetableContainer = document.getElementById("handrollVegetables");

  if (!proteinContainer || !vegetableContainer) return;

  proteinContainer.innerHTML = proteins.map(item => `
    <div class="gohan-admin-row">
      <input
        type="text"
        class="handroll-protein-name"
        value="${escapeHandrollOption(item.name)}"
        placeholder="Nombre de proteína"
      >
      <label>
        <input
          type="checkbox"
          class="handroll-protein-active"
          ${item.active ? "checked" : ""}
        >
        Activa
      </label>
      <button type="button" class="btn btn-outline handroll-remove-protein">
        Eliminar
      </button>
    </div>
  `).join("");

  vegetableContainer.innerHTML = vegetables.map(item => `
    <div class="gohan-admin-row">
      <input
        type="text"
        class="handroll-vegetable-name"
        value="${escapeHandrollOption(item.name)}"
        placeholder="Nombre de vegetal"
      >
      <label>
        <input
          type="checkbox"
          class="handroll-vegetable-active"
          ${item.active ? "checked" : ""}
        >
        Activo
      </label>
      <button type="button" class="btn btn-outline handroll-remove-vegetable">
        Eliminar
      </button>
    </div>
  `).join("");
}

function readHandrollOfferOptions() {
  const proteinContainer = document.getElementById("handrollProteins");
  const vegetableContainer = document.getElementById("handrollVegetables");

  return {
        proteins: proteinContainer
      ? [...proteinContainer.querySelectorAll(".gohan-admin-row")]
          .map(row => ({
            name: row.querySelector(".handroll-protein-name")?.value.trim() || "",
            active: row.querySelector(".handroll-protein-active")?.checked ?? false
          }))
          .filter(item => item.name !== "")
      : [],

    vegetables: vegetableContainer
      ? [...vegetableContainer.querySelectorAll(".gohan-admin-row")]
          .map(row => ({
            name: row.querySelector(".handroll-vegetable-name")?.value.trim() || "",
            active: row.querySelector(".handroll-vegetable-active")?.checked ?? false
          }))
          .filter(item => item.name !== "")
      : []
  };
}

document.addEventListener("click", (event) => {
  if (event.target.closest("#addHandrollProtein")) {
    const container = document.getElementById("handrollProteins");

    if (container) {
      container.insertAdjacentHTML("beforeend", `
        <div class="gohan-admin-row">
          <input type="text" class="handroll-protein-name" placeholder="Nombre de proteína">
          <label>
            <input type="checkbox" class="handroll-protein-active" checked>
            Activa
          </label>
          <button type="button" class="btn btn-outline handroll-remove-protein">Eliminar</button>
        </div>
      `);
    }
  }

  if (event.target.closest("#addHandrollVegetable")) {
    const container = document.getElementById("handrollVegetables");

    if (container) {
      container.insertAdjacentHTML("beforeend", `
        <div class="gohan-admin-row">
          <input type="text" class="handroll-vegetable-name" placeholder="Nombre de vegetal">
          <label>
            <input type="checkbox" class="handroll-vegetable-active" checked>
            Activo
          </label>
          <button type="button" class="btn btn-outline handroll-remove-vegetable">Eliminar</button>
        </div>
      `);
    }
  }

  if (event.target.closest(".handroll-remove-protein")) {
    event.target.closest(".gohan-admin-row")?.remove();
  }

  if (event.target.closest(".handroll-remove-vegetable")) {
    event.target.closest(".gohan-admin-row")?.remove();
  }
});


function renderCustomComboBuilder() {
  const container = document.querySelector("#customComboComponents");
  const addButton = document.querySelector("#addCustomComboComponent");

  if (!container || !addButton) return;

    let componentCount = 0;

  const newAddButton = addButton.cloneNode(true);
  addButton.parentNode.replaceChild(newAddButton, addButton);

  function addComponent() {
    componentCount++;

    const card = document.createElement("div");
    card.className = "custom-combo-component";
    card.style.cssText =
      "border:1px solid #ccc;padding:15px;margin:12px 0;border-radius:8px;";

    card.innerHTML = `
      <h4>Producto del combo ${componentCount}</h4>

      <label>Tipo de producto</label>
      <select data-field="product_type">
        <option value="handroll">Handroll</option>
        <option value="gohan">Gohan</option>
        <option value="roll">Roll</option>
        <option value="sushi_burger">Sushi Burger</option>
        <option value="other">Otro producto</option>
      </select>

      <label>Cantidad de productos</label>
      <input data-field="quantity" type="number" min="1" value="1">

      <hr>

      <label>¿Cómo se elegirán las proteínas?</label>
      <select data-field="protein_mode">
        <option value="fixed">Proteína fija</option>
        <option value="choose_unique">Cliente elige sin repetir</option>
      </select>

      <label>Proteína fija (si corresponde)</label>
      <input data-field="fixed_protein" type="text"
        placeholder="Ej: Pollo">

      <label>Proteínas disponibles para elegir</label>
      <p>Escribe una proteína por línea.</p>
      <textarea data-field="proteins" rows="4"
        placeholder="Pollo&#10;Camarón&#10;Kanikama"></textarea>

      <hr>

      <label>Vegetales disponibles</label>
      <p>Escribe un vegetal por línea.</p>
      <textarea data-field="vegetables" rows="4"
        placeholder="Cebollín&#10;Palta&#10;Pimentón&#10;Sin vegetal"></textarea>

      <label>
        <input data-field="cheese" type="checkbox">
        Permitir elegir con o sin queso crema
      </label>

      <label>
        <input data-field="nori" type="checkbox">
        Permitir elegir con o sin nori
      </label>

      <button type="button" data-remove-component>
        Eliminar este producto
      </button>
    `;

    container.appendChild(card);
  }

    newAddButton.addEventListener("click", addComponent);

  container.addEventListener("click", event => {
    const button = event.target.closest("[data-remove-component]");
    if (!button) return;

    button.closest(".custom-combo-component").remove();
  });

  addComponent();
}

function renderWeeklyPromoComponents(type) {
  const container = $("#weeklyPromoComponents");
  if (!container) return;

  const configurations = {
    simple: `
      <h4>Personalización de la oferta</h4>

      <label>Proteínas disponibles</label>
      <p>Agrega, modifica o desactiva las proteínas.</p>
      <div id="simpleProteins"></div>
      <button type="button" class="btn btn-outline" id="addSimpleProtein">
        + Agregar proteína
      </button>

      <hr>

      <label>Vegetales disponibles</label>
      <p>Agrega, modifica o desactiva los vegetales.</p>
      <div id="simpleVegetables"></div>
      <button type="button" class="btn btn-outline" id="addSimpleVegetable">
        + Agregar vegetal
      </button>

      <hr>

      <h4>Queso crema</h4>
      <label>
        <input type="checkbox" name="simple_cheese">
        Permitir elegir con o sin queso crema
      </label>

      <h4>Nori</h4>
      <label>
        <input type="checkbox" name="simple_nori">
        Permitir elegir con o sin nori
      </label>
    `,

   handroll_combo: `
  <h4>Configuración del Handroll</h4>

  <label>Tipo interno del producto</label>
  <select name="handroll_product_type">
    <option value="handroll" selected>Handroll</option>
  </select>

  <label>Cantidad de handroll incluidos</label>
  <input type="number" name="handroll_quantity" min="1" value="2" required>

  <hr>

  <h4>Proteínas disponibles</h4>
  <p>Agrega, modifica o desactiva las proteínas.</p>
  <div id="handrollProteins"></div>

  <button type="button" class="btn btn-outline" id="addHandrollProtein">
    + Agregar proteína
  </button>

  <hr>

  <h4>Vegetales disponibles</h4>
  <p>Agrega, modifica o desactiva los vegetales.</p>
  <div id="handrollVegetables"></div>

  <button type="button" class="btn btn-outline" id="addHandrollVegetable">
    + Agregar vegetal
  </button>

  <hr>

  <h4>Queso crema</h4>
  <label>
    <input type="checkbox" name="handroll_cheese" checked>
    Permitir elegir con o sin queso crema
  </label>
`,

    sushi_burger_combo: `
      <h4>Configuración de Sushi Burger</h4>
      <p>Las proteínas y vegetales se administran desde «Configuración Gohan» y se comparten entre los productos individuales y las promociones. El cliente elige una proteína y hasta 2 vegetales.</p>
      <label>Recargo por camarón ($)</label>
      <input type="number" name="burger_shrimp_extra" min="0" value="1000">
    `,

    gohan_combo: `
      <h4>Configuración del Combo Gohan</h4>
      <p>Las proteínas y vegetales se administran desde «Configuración Gohan». Cada Gohan permite elegir una proteína y hasta 3 vegetales.</p>
    `,

 
custom_combo: `
  <h4>Configuración del combo personalizado</h4>

  <p>
    Agrega los productos que formarán parte de esta promoción.
    Cada componente tendrá sus propias cantidades y opciones.
  </p>

  <div id="customComboComponents"></div>

  <button type="button" id="addCustomComboComponent">
    + Agregar producto al combo
  </button>

  <hr>

  <h4>Acompañamientos incluidos</h4>

  <label>
    <input type="checkbox" name="custom_fries">
    Papas fritas individuales
  </label>

  <label>
    <input type="checkbox" name="custom_drink">
    Bebida mini
  </label>

  <p>Marca solamente los acompañamientos que incluirá la promoción.</p>
`

  };

  container.innerHTML = configurations[type] || configurations.simple;
    if (type === "custom_combo") {
    renderCustomComboBuilder();
  }

   if (type === "simple") {
    renderSimpleOfferOptions();
  }

  if (type === "handroll_combo") {
    renderHandrollOfferOptions();
  }
  if (type !== "simple") {
    container.insertAdjacentHTML("beforeend", `
      <hr>
      <h4>Acompañamiento incluido en esta promoción</h4>
      <p>Escribe un solo acompañamiento. Se incluirá automáticamente por cada promoción comprada.</p>
      <input
        type="text"
        name="weekly_accompaniments"
        placeholder="Ejemplo: Bebida mini o Papas fritas individuales"
      >
    `);
  }
}

function renderWeeklyPromosAdmin() {
  const container = $("#weeklyPromosAdmin");
  if (!container) return;

  container.innerHTML = `
    <form id="weeklyPromoForm">
     <h3>Crear promoción semanal</h3>

<label>Tipo de oferta</label>
<select name="offer_type" required>
  <option value="simple">Oferta simple</option>
  <option value="handroll_combo">Combo Handroll</option>
  <option value="sushi_burger_combo">Combo Sushi Burger</option>
  <option value="gohan_combo">Combo Gohan</option>
  <option value="custom_combo">Combo personalizado</option>
</select>
<div id="weeklyPromoComponents">
  <p>Selecciona un tipo de oferta para configurar sus componentes.</p>
</div>
<label>Día de la promoción</label>
      <select name="day" required>
        ${weeklyPromoDays.map(day =>
          `<option value="${day}">${day}</option>`
        ).join("")}
      </select>

      <label>Nombre de la promoción</label>
      <input name="name" type="text" required
        placeholder="Ej: Jueves de Handroll">

      <label>Descripción</label>
      <textarea name="description"
        placeholder="Describe qué incluye la promoción"></textarea>

      <label>Precio</label>
      <input name="price" type="number" min="1" required
        placeholder="Ej: 5000">

<label>Imagen desde tu computador</label>
<input
  name="imageFile"
  id="weeklyPromoImageFile"
  type="file"
  accept="image/*"
>

<img
  id="weeklyPromoImagePreview"
  alt="Vista previa de la promoción"
  style="display:none;width:100%;max-width:220px;height:130px;object-fit:cover;margin:10px 0;border-radius:8px;"
>

<label>O dirección de imagen (URL)</label>
<input name="image" type="url"
  placeholder="https://...">

      <button type="submit">Agregar promoción</button>
    </form>

    <div id="weeklyPromoList"></div>
  `;



const offerTypeSelect = $("#weeklyPromoForm").elements.offer_type;

const componentDrafts = {};

if (offerTypeSelect) {
  renderWeeklyPromoComponents(offerTypeSelect.value);

  offerTypeSelect.addEventListener("change", () => {
    const previousType = offerTypeSelect.dataset.previousType ||
      offerTypeSelect.value;

    const container = $("#weeklyPromoComponents");

    if (container) {
      if (previousType === "simple") {
        componentDrafts.simple = readSimpleOfferOptions();

            } else if (previousType === "handroll_combo") {
        componentDrafts.handroll_combo = {
          options: readHandrollOfferOptions(),
          fields: [
            ...container.querySelectorAll("input, select, textarea")
          ].map(el => ({
            name: el.name,
            type: el.type,
            value: el.value,
            checked: el.checked
          }))
        };

     } else if (previousType === "custom_combo") {
  componentDrafts.custom_combo = {
    cards: [
      ...container.querySelectorAll(
        "#customComboComponents .custom-combo-component"
      )
    ].map(card => ({
      product_type: card.querySelector('[data-field="product_type"]').value,
      quantity: card.querySelector('[data-field="quantity"]').value,
      protein_mode: card.querySelector('[data-field="protein_mode"]').value,
      fixed_protein: card.querySelector('[data-field="fixed_protein"]').value,
      proteins: card.querySelector('[data-field="proteins"]').value,
      vegetables: card.querySelector('[data-field="vegetables"]').value,
      cheese: card.querySelector('[data-field="cheese"]').checked,
      nori: card.querySelector('[data-field="nori"]').checked
    })),

    fields: [
      ...container.querySelectorAll("input, select, textarea")
    ]
      .filter(el => !el.closest(".custom-combo-component"))
      .map(el => ({
        name: el.name,
        type: el.type,
        value: el.value,
        checked: el.checked
      }))
  };

      } else {
        componentDrafts[previousType] = [
          ...container.querySelectorAll("input, select, textarea")
        ].map(el => ({
          name: el.name,
          type: el.type,
          value: el.value,
          checked: el.checked
        }));
      }
    }

    const newType = offerTypeSelect.value;

    renderWeeklyPromoComponents(newType);
    if (newType === "custom_combo") {
      const savedComponents = componentDrafts.custom_combo?.cards || [];
      const customContainer = $("#customComboComponents");

      if (customContainer) {
        customContainer.innerHTML = "";

        savedComponents.forEach(saved => {
          $("#addCustomComboComponent").click();

          const cards = customContainer.querySelectorAll(
            ".custom-combo-component"
          );

          const card = cards[cards.length - 1];

          card.querySelector('[data-field="product_type"]').value =
            saved.product_type || "handroll";

          card.querySelector('[data-field="quantity"]').value =
            saved.quantity || 1;

          card.querySelector('[data-field="protein_mode"]').value =
            saved.protein_mode || "fixed";

          card.querySelector('[data-field="fixed_protein"]').value =
            saved.fixed_protein || "";

          card.querySelector('[data-field="proteins"]').value =
            saved.proteins || "";

          card.querySelector('[data-field="vegetables"]').value =
            saved.vegetables || "";

          card.querySelector('[data-field="cheese"]').checked =
            saved.cheese || false;

          card.querySelector('[data-field="nori"]').checked =
            saved.nori || false;
        });
      }
    }
    if (newType === "simple") {
      if (componentDrafts.simple) {
        renderSimpleOfferOptions(componentDrafts.simple);
      }

    } else {
      const draft = componentDrafts[newType];

      if (newType === "handroll_combo" && draft?.options) {
        renderHandrollOfferOptions(draft.options);
      }

      const savedFields = (
  newType === "handroll_combo" ||
  newType === "custom_combo"
)
  ? (draft?.fields || [])
  : (draft || []);

      const newContainer = $("#weeklyPromoComponents");

      if (newContainer) {
        newContainer.querySelectorAll("input, select, textarea").forEach(el => {
          const saved = savedFields.find(field =>
            field.name === el.name &&
            field.type === el.type &&
            (el.type !== "checkbox" && el.type !== "radio"
              ? true
              : field.value === el.value)
          );

          if (!saved) return;

          if (el.type === "checkbox" || el.type === "radio") {
            el.checked = saved.checked;
          } else {
            el.value = saved.value;
          }
        });
      }
    }

    offerTypeSelect.dataset.previousType = newType;
  });

  offerTypeSelect.dataset.previousType = offerTypeSelect.value;
}



  const weeklyImageInput = $("#weeklyPromoImageFile");
const weeklyImagePreview = $("#weeklyPromoImagePreview");

if (weeklyImageInput && weeklyImagePreview) {
  weeklyImageInput.addEventListener("change", () => {
    const file = weeklyImageInput.files[0];

    if (!file) {
      weeklyImagePreview.style.display = "none";
      weeklyImagePreview.removeAttribute("src");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert("La imagen supera el límite de 5 MB.");
      weeklyImageInput.value = "";
      weeklyImagePreview.style.display = "none";
      return;
    }

    weeklyImagePreview.src = URL.createObjectURL(file);
    weeklyImagePreview.style.display = "block";
  });
}

$("#weeklyPromoForm").onsubmit = async event => {
  event.preventDefault();

  const form = event.currentTarget;
  const editingId = form.dataset.editingId || "";
  const existingPromo = weeklyPromos.find(
    item => item.id === editingId
  );

  const submitButton = form.querySelector('button[type="submit"]');

  let image = form.elements.image.value.trim();
  const imageFile = form.elements.imageFile.files[0];

  try {
    submitButton.disabled = true;
    submitButton.textContent = imageFile
      ? "Subiendo imagen..."
      : editingId
        ? "Guardando cambios..."
        : "Agregando promoción...";

    if (imageFile) {
  if (imageFile.size > 5 * 1024 * 1024) {
    throw new Error("La imagen supera el límite de 5 MB.");
  }

  image = await uploadImage(imageFile);
}

const previousComponents = existingPromo?.components || {};
    if (form.elements.offer_type.value === "custom_combo") {
      const comboCards = form.querySelectorAll(
        "#customComboComponents .custom-combo-component"
      );

      if (!comboCards.length) {
        throw new Error("Agrega al menos un producto al combo.");
      }

      for (const card of comboCards) {
        const quantity = Number(
          card.querySelector('[data-field="quantity"]').value
        );

        if (!Number.isInteger(quantity) || quantity < 1) {
          throw new Error("Cada producto del combo debe tener una cantidad válida.");
        }

        const proteinMode =
          card.querySelector('[data-field="protein_mode"]').value;

        const fixedProtein =
          card.querySelector('[data-field="fixed_protein"]').value.trim();

        const proteins =
          card.querySelector('[data-field="proteins"]').value
            .split("\n").map(item => item.trim()).filter(item => item !== "");

        if (proteinMode === "fixed" && !fixedProtein) {
          throw new Error("Indica la proteína fija de cada producto.");
        }

        if (proteinMode === "choose_unique" && proteins.length < quantity) {
          throw new Error(
            "Debes ingresar al menos tantas proteínas como productos para poder elegir sin repetir."
          );
        }
      }
    }
const simpleConfig = form.elements.offer_type.value === "simple"
  ? readSimpleOfferOptions()
  : {
      proteins: previousComponents.simple_proteins_config ||
        (previousComponents.simple_protein_options || []).map(name => ({
          name,
          active: true
        })),

      vegetables: previousComponents.simple_vegetables_config ||
        (previousComponents.simple_vegetable_options || []).map(name => ({
          name,
          active: true
        })),

      cheese: previousComponents.simple_cheese ?? false,
      nori: previousComponents.simple_nori ?? false
    };

    const promo = {
      id: editingId || String(Date.now()),
      day: form.elements.day.value,
      offer_type: form.elements.offer_type.value,
      name: form.elements.name.value.trim(),
      description: form.elements.description.value.trim(),
      price: Number(form.elements.price.value),
      image,

    

components: {
simple_proteins_config: simpleConfig.proteins,
simple_vegetables_config: simpleConfig.vegetables,

simple_protein_options: simpleConfig.proteins
  .filter(item => item.active)
  .map(item => item.name),

simple_vegetable_options: simpleConfig.vegetables
  .filter(item => item.active)
  .map(item => item.name),

simple_cheese: simpleConfig.cheese,
simple_nori: simpleConfig.nori,
 
  handroll_proteins_config: readHandrollOfferOptions().proteins,

  handroll_vegetables_config: readHandrollOfferOptions().vegetables,

  handroll_proteins: readHandrollOfferOptions().proteins
    .filter(item => item.active)
    .map(item => item.name),

  handroll_vegetables: readHandrollOfferOptions().vegetables
    .filter(item => item.active)
    .map(item => item.name),

  handroll_cheese: form.querySelector('[name="handroll_cheese"]')?.checked ?? false,

  handroll_product_type: form.querySelector('[name="handroll_product_type"]')?.value || "handroll",

  handroll_quantity: Number(form.querySelector('[name="handroll_quantity"]')?.value || 2),

  burger_proteins: readGohanConfig().proteins.filter(item => item.active !== false).map(item => item.name),
  burger_vegetables: readGohanConfig().vegetables.filter(item => item.active !== false).map(item => item.name),
  burger_no_vegetable: true,
  burger_cheese: true,
  burger_shrimp_extra: Number(form.querySelector('[name="burger_shrimp_extra"]')?.value || 0),
  gohan_proteins: readGohanConfig().proteins.filter(item => item.active !== false).map(item => item.name),
  gohan_vegetables: [],
  gohan_vegetable_options: readGohanConfig().vegetables.filter(item => item.active !== false).map(item => item.name),
  gohan_cheese: true,

  custom_product_type: form.querySelector('[name="custom_product_type"]')?.value || "",
  custom_quantity: Number(form.querySelector('[name="custom_quantity"]')?.value || 1),

  custom_proteins: (form.querySelector('[name="custom_protein_options"]')?.value || "")
    .split("\n").map(item => item.trim()).filter(item => item !== ""),

  custom_vegetables: (form.querySelector('[name="custom_vegetable_options"]')?.value || "")
    .split("\n").map(item => item.trim()).filter(item => item !== ""),

  custom_cheese: form.querySelector('[name="custom_cheese"]')?.checked ?? false,
  custom_fries: form.querySelector('[name="custom_fries"]')?.checked ?? false,
  custom_drink: form.querySelector('[name="custom_drink"]')?.checked ?? false,
  custom_combo_components: [
    ...form.querySelectorAll(
      "#customComboComponents .custom-combo-component"
    )
  ].map(card => ({
    product_type: card.querySelector('[data-field="product_type"]').value,
    quantity: Number(card.querySelector('[data-field="quantity"]').value || 1),
    protein_mode: card.querySelector('[data-field="protein_mode"]').value,
    fixed_protein: card.querySelector('[data-field="fixed_protein"]').value.trim(),

    proteins: card.querySelector('[data-field="proteins"]').value
      .split("\n").map(item => item.trim()).filter(item => item !== ""),

    vegetables: card.querySelector('[data-field="vegetables"]').value
      .split("\n").map(item => item.trim()).filter(item => item !== ""),

    cheese: card.querySelector('[data-field="cheese"]').checked,
    nori: card.querySelector('[data-field="nori"]').checked
  })),
  weekly_accompaniments: (form.querySelector('[name="weekly_accompaniments"]')?.value || "")
    .split("\n").map(item => item.trim()).filter(item => item !== "")
},



      active: existingPromo ? existingPromo.active : true
    };

    if (!promo.name || !Number.isFinite(promo.price) || promo.price <= 0) {
      throw new Error("Completa el nombre y un precio válido.");
    }

    const updatedPromos = editingId
      ? weeklyPromos.map(item =>
          item.id === editingId ? promo : item
        )
      : [...weeklyPromos, promo];

    await saveWeeklyPromos(updatedPromos);

    alert(editingId
      ? "¡Promoción actualizada correctamente!"
      : "¡Promoción agregada correctamente!"
    );
form.dataset.editingId = "";
form.dataset.editingId = "";
form.reset();

Object.keys(componentDrafts).forEach(type => {
  delete componentDrafts[type];
});

const componentsContainer = $("#weeklyPromoComponents");

if (componentsContainer) {
  renderWeeklyPromoComponents(form.elements.offer_type.value);
}

form.elements.offer_type.dataset.previousType =
  form.elements.offer_type.value;

if (imageFile) {
  form.elements.imageFile.value = "";
}
    if (imageFile) {
      form.elements.imageFile.value = "";
    }

  } catch (error) {
    alert("No se pudo guardar la promoción: " + error.message);

  } finally {
    submitButton.disabled = false;
   submitButton.textContent = "Agregar promoción";
  }
};

  const list = $("#weeklyPromoList");

  weeklyPromoDays.forEach(day => {
    const dayPromos = weeklyPromos.filter(
      promo => promo.day === day
    );

    const section = document.createElement("div");
    section.className = "weekly-promo-day";

    const title = document.createElement("h3");
    title.textContent = day;
    section.appendChild(title);

    if (!dayPromos.length) {
      const empty = document.createElement("p");
      empty.textContent = "Todavía no hay promociones para este día.";
      section.appendChild(empty);
    }

    dayPromos.forEach(promo => {
      const item = document.createElement("div");
      item.className = "weekly-promo-item";

      const name = document.createElement("strong");
      name.textContent = promo.name || "Promoción sin nombre";

      const price = document.createElement("p");
      price.textContent = "$" +
        Number(promo.price || 0).toLocaleString("es-CL");

      const status = document.createElement("small");
      status.textContent = promo.active ? "Activa" : "Inactiva";

          const actions = document.createElement("div");

      const toggleButton = document.createElement("button");
      toggleButton.type = "button";
      toggleButton.textContent = promo.active ? "Desactivar" : "Activar";

      toggleButton.onclick = async () => {
        try {
          const updated = weeklyPromos.map(item =>
            item.id === promo.id
              ? { ...item, active: !item.active }
              : item
          );

          await saveWeeklyPromos(updated);
        } catch (error) {
          alert("No se pudo actualizar: " + error.message);
        }
      };

      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.textContent = "Editar";

editButton.onclick = () => {
  const form = $("#weeklyPromoForm");
  const components = promo.components || {};

  // Cargar datos principales
  form.elements.day.value = promo.day;
  form.elements.offer_type.value = promo.offer_type || "simple";
  Object.keys(componentDrafts).forEach(type => {
  delete componentDrafts[type];
});

form.elements.offer_type.dataset.previousType =
  form.elements.offer_type.value;
  form.elements.name.value = promo.name || "";
  form.elements.description.value = promo.description || "";
  form.elements.price.value = promo.price || "";

  // Mostrar las opciones correspondientes al tipo de oferta
  renderWeeklyPromoComponents(form.elements.offer_type.value);
    // Recuperar los acompañamientos guardados
  const weeklyAccompaniments = form.querySelector('[name="weekly_accompaniments"]');

  if (weeklyAccompaniments) {
    weeklyAccompaniments.value = (
      components.weekly_accompaniments || []
    ).join("\n");
  }
  // Recuperar los vegetales disponibles para Gohan
  const gohanVegetableOptions = form.querySelector(
    '[name="gohan_vegetable_options"]'
  );

  if (gohanVegetableOptions) {
    gohanVegetableOptions.value = (
      components.gohan_vegetable_options || []
    ).join("\n");
  }
 
// Cargar opciones de Oferta simple
if (promo.offer_type === "simple") {
  const simpleProteinsConfig = Array.isArray(components.simple_proteins_config)
    ? components.simple_proteins_config
    : (components.simple_protein_options || []).map(name => ({
        name,
        active: true
      }));

  const simpleVegetablesConfig = Array.isArray(components.simple_vegetables_config)
    ? components.simple_vegetables_config
    : (components.simple_vegetable_options || []).map(name => ({
        name,
        active: true
      }));

  renderSimpleOfferOptions({
    proteins: simpleProteinsConfig,
    vegetables: simpleVegetablesConfig,
    cheese: components.simple_cheese ?? false,
    nori: components.simple_nori ?? false
  });
}


  // Cargar opciones del Handroll
  const handrollProteinConfig = components.handroll_proteins_config || components.handroll_proteins || [
    "Pollo",
    "Camarón",
    "Kanikama"
  ];

  const handrollVegetableConfig = components.handroll_vegetables_config || components.handroll_vegetables || [
    "Cebollín",
    "Palta",
    "Pimentón",
    "Sin vegetal"
  ];

  renderHandrollOfferOptions({
    proteins: handrollProteinConfig,
    vegetables: handrollVegetableConfig
  });

  const handrollCheese = form.querySelector('[name="handroll_cheese"]');
  if (handrollCheese) {
    handrollCheese.checked = components.handroll_cheese ?? false;
  }

  const handrollProductType = form.querySelector('[name="handroll_product_type"]');
  if (handrollProductType) {
    handrollProductType.value = components.handroll_product_type || "handroll";
  }

  const handrollQuantity = form.querySelector('[name="handroll_quantity"]');
  if (handrollQuantity) {
    handrollQuantity.value = components.handroll_quantity ?? 2;
  }

  // Cargar opciones de Sushi Burger
  form.querySelectorAll('[name="burger_protein"]').forEach(el => {
    el.checked = (components.burger_proteins || []).includes(el.value);
  });

  form.querySelectorAll('[name="burger_vegetable"]').forEach(el => {
    el.checked = (components.burger_vegetables || []).includes(el.value);
  });

  const burgerNoVegetable = form.querySelector('[name="burger_no_vegetable"]');
  if (burgerNoVegetable) {
    burgerNoVegetable.checked = components.burger_no_vegetable ?? false;
  }

  const burgerCheese = form.querySelector('[name="burger_cheese"]');
  if (burgerCheese) {
    burgerCheese.checked = components.burger_cheese ?? false;
  }

  const shrimpExtra = form.querySelector('[name="burger_shrimp_extra"]');
  if (shrimpExtra) {
    shrimpExtra.value = components.burger_shrimp_extra ?? 1000;
  }

 // Cargar opciones del Combo Gohan
form.querySelectorAll('[name="gohan_protein"]').forEach(el => {
  el.checked = (components.gohan_proteins || []).includes(el.value);
});

  const gohanCheese = form.querySelector('[name="gohan_cheese"]');
  if (gohanCheese) {
    gohanCheese.checked = components.gohan_cheese ?? false;
  }

  

  // Recuperar componentes del Combo personalizado
  if (promo.offer_type === "custom_combo") {
    const customContainer = form.querySelector("#customComboComponents");

    if (customContainer) {
      customContainer.innerHTML = "";

      const savedComponents = components.custom_combo_components || [];

      savedComponents.forEach(saved => {
        $("#addCustomComboComponent").click();

        const cards = customContainer.querySelectorAll(
          ".custom-combo-component"
        );

        const card = cards[cards.length - 1];

        card.querySelector('[data-field="product_type"]').value =
          saved.product_type || "handroll";

        card.querySelector('[data-field="quantity"]').value =
          saved.quantity ?? 1;

        card.querySelector('[data-field="protein_mode"]').value =
          saved.protein_mode || "fixed";

        card.querySelector('[data-field="fixed_protein"]').value =
          saved.fixed_protein || "";

        card.querySelector('[data-field="proteins"]').value =
          (saved.proteins || []).join("\n");

        card.querySelector('[data-field="vegetables"]').value =
          (saved.vegetables || []).join("\n");

        card.querySelector('[data-field="cheese"]').checked =
          saved.cheese ?? false;

        card.querySelector('[data-field="nori"]').checked =
          saved.nori ?? false;
      });
    }
  }
  // Recuperar acompañamientos del Combo personalizado
  const customFries = form.querySelector('[name="custom_fries"]');
  if (customFries) {
    customFries.checked = components.custom_fries ?? false;
  }

  const customDrink = form.querySelector('[name="custom_drink"]');
  if (customDrink) {
    customDrink.checked = components.custom_drink ?? false;
  }
  // Identificar la promoción que estamos editando
  form.dataset.editingId = promo.id;
const submitButton = form.querySelector('button[type="submit"]');
submitButton.textContent = "Guardar cambios";
  form.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });

  alert("Promoción cargada. Puedes modificar sus datos.");
};

      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.textContent = "Eliminar";

      deleteButton.onclick = async () => {
        if (!confirm(`¿Eliminar la promoción "${promo.name}"?`)) return;

        try {
          const updated = weeklyPromos.filter(
            item => item.id !== promo.id
          );

          await saveWeeklyPromos(updated);
        } catch (error) {
          alert("No se pudo eliminar: " + error.message);
        }
      };

      actions.append(toggleButton, editButton, deleteButton);
      item.append(name, price, status, actions);
      section.appendChild(item);
    });

    list.appendChild(section);
  });
}
$("#loginBtn").onclick = async () => {
  const response = await fetch("/api/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: $("#password").value })
  });

  if (!response.ok) {
    $("#loginMsg").textContent =
      "No se pudo ingresar. Revisa la contraseña.";
    return;
  }

  const data = await response.json();
  token = data.token;

  $("#login").hidden = true;
  $("#editor").hidden = false;

  try {
    ensureProductFields();
    await loadSettings();
    await load();
    // No volver a sembrar productos automáticamente: las eliminaciones del administrador deben ser permanentes.
    await loadOrders();
  } catch (error) {
    alert(error.message);
  }
};

$("#password").addEventListener("keydown", event => {
  if (event.key === "Enter") {
    event.preventDefault();
    $("#loginBtn").click();
  }
});

// GUARDAR IDENTIDAD

$("#settingsForm").onsubmit = async event => {
  event.preventDefault();

  const form = event.target;
  const button = form.querySelector('button[type="submit"]');
  const message = $("#settingsMsg");

  button.disabled = true;
  message.textContent = "Guardando identidad...";

  try {
    const data = Object.fromEntries(new FormData(form));

    data.whatsapp =
      form.elements.whatsapp.value.trim() || settings.whatsapp || "";

    data.logo = settings.logo || "";
    data.mobile_logo = settings.mobile_logo || "";
    data.hero_image = settings.hero_image || "";
    let heroImages = [];
    try { heroImages = Array.isArray(settings.hero_images) ? [...settings.hero_images] : JSON.parse(settings.hero_images || "[]"); }
    catch { heroImages = []; }
    if (!heroImages.length && settings.hero_image) heroImages = [settings.hero_image];
    data.typography = JSON.stringify(currentTypography);
data.gohan_config = settings.gohan_config || "{}";
    data.custom_roll_config = settings.custom_roll_config || JSON.stringify(defaultCustomRollConfig);
    const images = [
      ["logoFile", "logo"],
      ["mobileLogoFile", "mobile_logo"]
    ];

    for (const [inputId, field] of images) {
      const file = $("#" + inputId).files[0];

      if (file) {
        message.textContent = "Subiendo fotografías...";
        data[field] = await uploadImage(file);
      }
    }

    for (let i = 1; i <= 4; i++) {
      const file = $("#heroFile" + i)?.files[0];
      if (file) {
        if (file.size > 5 * 1024 * 1024) throw new Error("Cada fotografía de portada debe pesar máximo 5 MB.");
        message.textContent = "Subiendo fotografías de portada...";
        heroImages[i - 1] = await uploadImage(file);
      }
    }
    data.hero_images = JSON.stringify(heroImages.filter(Boolean));
    data.hero_image = heroImages[0] || "";
    const response = await api("/api/settings", {
      method: "PUT",
      body: JSON.stringify(data)
    });

    if (!response.ok) {
      throw new Error(await response.text());
    }

    settings = { ...settings, ...data };
    fillSettings(settings);

    ["logoFile", "mobileLogoFile", "heroFile1", "heroFile2", "heroFile3", "heroFile4"].forEach(id => {
      $("#" + id).value = "";
    });

    message.textContent = "Identidad guardada correctamente.";

  } catch (error) {
    message.textContent = error.message;
  } finally {
    button.disabled = false;
  }
};

// GUARDAR HORARIO Y ESTADO DE LA TIENDA
$("#saveStoreOperation")?.addEventListener("click", async () => {
  const button = $("#saveStoreOperation");
  const message = $("#storeOperationMsg");
  const operation = {
    hours_enabled: $("#storeHoursEnabled").checked,
    manual_closed: $("#storeManualClosed").checked,
    closed_message: String($("#storeClosedMessage").value || "").trim()
  };
  if (operation.manual_closed && !operation.closed_message) {
    alert("Escribe el mensaje que verán los clientes cuando la tienda esté cerrada.");
    return;
  }
  button.disabled = true;
  message.textContent = "Guardando configuración...";
  try {
    const response = await api("/api/settings", {
      method: "PUT",
      body: JSON.stringify({ store_operation: operation })
    });
    if (!response.ok) throw new Error(await response.text());
    settings = { ...settings, store_operation: operation };
    message.textContent = operation.manual_closed
      ? "Tienda cerrada. El mensaje se mostrará a los clientes."
      : operation.hours_enabled
        ? "Horario automático guardado."
        : "Restricción automática desactivada.";
  } catch (error) {
    message.textContent = error.message || "No se pudo guardar.";
  } finally {
    button.disabled = false;
  }
});

// GUARDAR TIPOGRAFÍA

$("#typographyForm").onsubmit = async event => {
  event.preventDefault();

  const form = event.target;
  const button = form.querySelector('button[type="submit"]');
  const message = $("#typographyMsg");

  button.disabled = true;
  message.textContent = "Guardando diseño y tipografía...";

  try {
    currentTypography = readTypography();

    const data = {
      ...settings,
      typography: JSON.stringify(currentTypography)
    };

    const response = await api("/api/settings", {
      method: "PUT",
      body: JSON.stringify(data)
    });

    if (!response.ok) {
      throw new Error(await response.text());
    }

    settings.typography = data.typography;
    message.textContent = "Diseño y tipografía guardados correctamente.";

  } catch (error) {
    message.textContent = error.message;
  } finally {
    button.disabled = false;
  }
};

// CATÁLOGO DE PRODUCTOS

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function isTrue(value) {
  return value === true || value === 1 || value === "1";
}

function money(value) {
  return "$" + Number(value || 0).toLocaleString("es-CL");
}

function safeImageURL(value) {
  try {
    const url = new URL(String(value || ""), location.origin);
    if (url.protocol === "https:" || url.origin === location.origin) {
      return url.href;
    }
  } catch {}
  return "";
}

function productTypeLabel(type) {
  return productTypes.find(item => item[0] === type)?.[1] || "Otro";
}

let catalogSearchTerm = "";
let catalogCategory = "";
let catalogStatus = "all";

function getFilteredProducts() {
  const term = catalogSearchTerm.trim().toLocaleLowerCase("es-CL");
  return products.filter(product => {
    const searchable = [
      product.name,
      product.category,
      product.description,
      productTypeLabel(product.product_type)
    ].join(" ").toLocaleLowerCase("es-CL");
    if (term && !searchable.includes(term)) return false;
    if (catalogCategory && product.category !== catalogCategory) return false;
    if (catalogStatus === "available" && !isTrue(product.available)) return false;
    if (catalogStatus === "unavailable" && isTrue(product.available)) return false;
    if (catalogStatus === "featured" && !isTrue(product.featured)) return false;
    return true;
  });
}

function syncCatalogFilters() {
  const categorySelect = $("#catalogCategoryFilter");
  if (!categorySelect) return;
  const categories = [...new Set(products.map(product => product.category).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "es-CL"));
  const current = catalogCategory;
  categorySelect.innerHTML = '<option value="">Todas las categorías</option>' +
    categories.map(category =>
      `<option value="${escapeHTML(category)}">${escapeHTML(category)}</option>`
    ).join("");
  categorySelect.value = categories.includes(current) ? current : "";
  catalogCategory = categorySelect.value;
}

function renderProducts() {
  const container = $("#items");
  const visibleProducts = getFilteredProducts();
  const count = $("#catalogCount");

  if (count) {
    count.textContent = visibleProducts.length === products.length
      ? `${products.length} producto${products.length === 1 ? "" : "s"} en el catálogo`
      : `${visibleProducts.length} de ${products.length} productos`;
  }

  if (!products.length) {
    container.innerHTML = `
      <div class="catalog-empty">
        <span class="catalog-empty-icon">＋</span>
        <strong>Tu catálogo todavía está vacío</strong>
        <p>Agrega tu primer producto usando el formulario de arriba.</p>
      </div>
    `;
    return;
  }

  if (!visibleProducts.length) {
    container.innerHTML = `
      <div class="catalog-empty">
        <strong>No encontramos productos</strong>
        <p>Prueba con otra búsqueda o cambia los filtros.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = visibleProducts.map(product => {
    const id = escapeHTML(product.id);
    const name = escapeHTML(product.name);
    const category = escapeHTML(product.category);
    const type = escapeHTML(productTypeLabel(product.product_type));
    const description = escapeHTML(product.description || "");
    const price = money(product.price);
    const available = isTrue(product.available);
    const featured = isTrue(product.featured);
    const draft = parseOptions(product.options).catalog_draft === true;
    const image = safeImageURL(product.image);

    return `
      <article class="rowitem product-admin-card">
        <div class="product-admin-photo">
          ${image
            ? `<img src="${escapeHTML(image)}" alt="${name}" loading="lazy" onerror="this.style.display='none'">`
            : `<div class="product-no-photo"><span>🍣</span><small>Sin fotografía</small></div>`
          }
        </div>
        <div class="product-admin-info">
          <div class="product-admin-title-row">
            <h3>${name}</h3>
            <strong class="product-admin-price">${price}</strong>
          </div>
          <div class="product-admin-meta">
            <span class="product-admin-category">${category}</span>
            <span class="product-admin-type">Tipo: ${type}</span>
            ${draft ? '<span class="product-admin-type">Borrador · completar datos</span>' : ''}
          </div>
          ${description ? `<p class="product-admin-description">${description}</p>` : '<p class="product-admin-description product-admin-no-description">Sin descripción agregada.</p>'}
          <div class="product-admin-status">
            <span class="product-status-pill ${available ? "is-available" : "is-unavailable"}">
              <span aria-hidden="true">●</span> ${available ? "Disponible" : "Agotado"}
            </span>
            ${featured ? '<span class="product-status-pill is-featured">★ Destacado</span>' : ""}
          </div>
        </div>
        <div class="product-admin-actions">
          <button type="button" class="product-action-primary" data-edit="${id}">Editar producto</button>
          <button type="button" data-toggle-available="${id}">
            ${available ? "Marcar agotado" : "Activar producto"}
          </button>
          <button type="button" data-toggle-featured="${id}">
            ${featured ? "Quitar destacado" : "Destacar"}
          </button>
          <button type="button" class="product-action-delete" data-del="${id}">Eliminar</button>
        </div>
      </article>
    `;
  }).join("");
}

$("#catalogSearch")?.addEventListener("input", event => {
  catalogSearchTerm = event.target.value;
  renderProducts();
});

$("#catalogCategoryFilter")?.addEventListener("change", event => {
  catalogCategory = event.target.value;
  renderProducts();
});

$("#catalogStatusFilter")?.addEventListener("change", event => {
  catalogStatus = event.target.value;
  renderProducts();
});

$("#catalogClearFilters")?.addEventListener("click", () => {
  catalogSearchTerm = "";
  catalogCategory = "";
  catalogStatus = "all";
  $("#catalogSearch").value = "";
  $("#catalogStatusFilter").value = "all";
  syncCatalogFilters();
  renderProducts();
});

async function load() {
  const response = await api("/api/products");

  if (!response.ok) {
    throw new Error("No se pudieron cargar los productos.");
  }

  products = await response.json();
  syncCatalogFilters();
  renderProducts();
}

// Agrega las bebidas iniciales una sola vez, sin sobrescribir productos existentes.
async function ensureInitialBeverages() {
  const initialBeverages = [
    { id: "ichiban-bebida-coca-cola-15lt", name: "Coca-Cola 1,5 litros", price: 2700 },
    { id: "ichiban-bebida-coca-cola-lata-350cc", name: "Coca-Cola lata 350 cc", price: 1500 },
    { id: "ichiban-bebida-score", name: "Score", price: 1800 }
  ];

  for (const beverage of initialBeverages) {
    const exists = products.some(product =>
      String(product.name || "").trim().toLocaleLowerCase("es-CL") ===
      beverage.name.toLocaleLowerCase("es-CL")
    );
    if (exists) continue;

    const response = await api("/api/products", {
      method: "POST",
      body: JSON.stringify({
        ...beverage,
        category: "Bebidas",
        description: "Bebida para acompañar tu pedido.",
        image: "",
        available: true,
        featured: false,
        product_type: "beverage",
        options: {}
      })
    });

    if (!response.ok) {
      throw new Error("No se pudo agregar " + beverage.name + ": " + await response.text());
    }
  }

  await load();
}

// Completa el catálogo base sin duplicar ni alterar productos existentes.
// Los registros nuevos quedan como borradores: precio 0, no disponibles y ocultos en la web.
function catalogNameKey(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es-CL")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

async function ensureCatalogBaseProducts() {
  const catalogBase = [
    { name: "Golden Ichiban Ebi o Sake", category: "Rolls Signature", type: "roll", aliases: ["Golden Ichiban"] },
    { name: "Snow Ebi Tropical", category: "Rolls Signature", type: "roll" },
    { name: "Norimaki Furay", category: "Rolls Signature", type: "roll" },
    { name: "Masago Ichiban", category: "Rolls Signature", type: "roll" },
    { name: "Acevichado Ebi", category: "Rolls Signature", type: "roll" },
    { name: "Acevichado Sake", category: "Rolls Signature", type: "roll" },
    { name: "Acevichado Salsa", category: "Rolls Signature", type: "roll" },

    { name: "Hosomaki Salmón", category: "Rolls clásicos", type: "roll" },
    { name: "Hosomaki Camarón", category: "Rolls clásicos", type: "roll" },
    { name: "Hosomaki Furay", category: "Rolls clásicos", type: "roll" },
    { name: "Gunkan Salmón", category: "Rolls clásicos", type: "roll" },
    { name: "Gunkan Camarón", category: "Rolls clásicos", type: "roll" },
    { name: "Gunkan Teri", category: "Rolls clásicos", type: "roll" },
    { name: "Onigiri", category: "Rolls clásicos", type: "roll" },
    { name: "Nigiri Salmón", category: "Rolls clásicos", type: "roll" },
    { name: "Nigiri Camarón", category: "Rolls clásicos", type: "roll" },
    { name: "Roll Fresa Ichiban", category: "Rolls clásicos", type: "roll" },
    { name: "Arma tu Roll", category: "Rolls clásicos", type: "roll", aliases: ["Arma tu Roll clásico"] },

    { name: "Handroll Pollo", category: "Street Food", type: "handroll" },
    { name: "Handroll Ebi", category: "Street Food", type: "handroll", aliases: ["Handroll Camarón"] },
    { name: "Handroll Kanikama", category: "Street Food", type: "handroll" },
    { name: "Handroll Beef", category: "Street Food", type: "handroll" },
    { name: "Handroll Especial", category: "Street Food", type: "handroll" },
    { name: "Sushi Burger Pollo", category: "Street Food", type: "dish" },
    { name: "Sushi Burger Ebi", category: "Street Food", type: "dish", aliases: ["Sushi Burger Camarón"] },
    { name: "Sushipleto Ebi o Sake Acevichado", category: "Street Food", type: "other" },
    { name: "Sushipleto Ebi o Sake", category: "Street Food", type: "other" },
    { name: "Sushipleto Chicken", category: "Street Food", type: "other" },

    { name: "Ichiban Balls", category: "Entradas & para compartir", type: "side" },
    { name: "Empanadas de queso", category: "Entradas & para compartir", type: "side" },
    { name: "Arrollados primavera", category: "Entradas & para compartir", type: "side" },
    { name: "Arrollados jamón y queso", category: "Entradas & para compartir", type: "side" },
    { name: "Empanaditas pollo mandarín", category: "Entradas & para compartir", type: "side" },
    { name: "Papas fritas grandes", category: "Entradas & para compartir", type: "side" },
    { name: "Papas fritas individuales", category: "Entradas & para compartir", type: "side" },
    { name: "Ebi masa filo", category: "Entradas & para compartir", type: "side" },
    { name: "Ebi Furay", category: "Entradas & para compartir", type: "side" },
    { name: "Gyozas de cerdo", category: "Entradas & para compartir", type: "side" },
    { name: "Empanadas camarón queso", category: "Entradas & para compartir", type: "side" },
    { name: "Wantan", category: "Entradas & para compartir", type: "side" },

    { name: "Promoción 20 piezas mixtas", category: "Promociones Ichiban", type: "promotion" },
    { name: "Promoción 30 piezas Panko", category: "Promociones Ichiban", type: "promotion" },
    { name: "Promoción 30 piezas mixtas", category: "Promociones Ichiban", type: "promotion" },
    { name: "Promoción 40 piezas mixtas", category: "Promociones Ichiban", type: "promotion" },
    { name: "Promoción 50 piezas mixtas", category: "Promociones Ichiban", type: "promotion" },
    { name: "Promoción 60 piezas mixtas", category: "Promociones Ichiban", type: "promotion" },

    { name: "Torta Corazón Ichiban", category: "Tortas Ichiban", type: "other" },
    { name: "Torta Sushi 60 piezas", category: "Tortas Ichiban", type: "other" },
    { name: "Torta Ichiban", category: "Tortas Ichiban", type: "other" }
  ];

  const existingNames = new Set(products.map(product => catalogNameKey(product.name)));
  let added = 0;

  for (const item of catalogBase) {
    const possibleNames = [item.name, ...(item.aliases || [])].map(catalogNameKey);
    if (possibleNames.some(name => existingNames.has(name))) continue;

    const id = "ichiban-base-" + catalogNameKey(item.name).replace(/\s+/g, "-");
    const response = await api("/api/products", {
      method: "POST",
      body: JSON.stringify({
        id,
        name: item.name,
        category: item.category,
        description: "",
        price: 0,
        image: "",
        available: false,
        featured: false,
        product_type: item.type,
        options: {
          catalog_draft: true,
          catalog_draft_note: "Completar precio, descripción, fotografía e ingredientes antes de publicar."
        }
      })
    });

    if (!response.ok) {
      throw new Error("No se pudo preparar " + item.name + ": " + await response.text());
    }

    existingNames.add(catalogNameKey(item.name));
    added++;
  }

  if (added) await load();
  return added;
}

// ACTUALIZAR DISPONIBILIDAD O DESTACADO

async function updateProduct(product, changes) {
  const buttons = $("#items").querySelectorAll("button");
  buttons.forEach(button => button.disabled = true);

  try {
    const updated = {
      ...product,
      ...changes,
      options: parseOptions(product.options),
      available: changes.available !== undefined
        ? changes.available
        : isTrue(product.available),
      featured: changes.featured !== undefined
        ? changes.featured
        : isTrue(product.featured)
    };

    const response = await api("/api/products", {
      method: "POST",
      body: JSON.stringify(updated)
    });

    if (!response.ok) {
      throw new Error(await response.text());
    }

    await load();

    if (changes.available !== undefined) {
      showAdminToast(
        changes.available
          ? "✓ Producto activado y disponible en el menú."
          : "✓ Producto marcado como agotado."
      );
    } else if (changes.featured !== undefined) {
      showAdminToast(
        changes.featured
          ? "★ Producto destacado correctamente."
          : "✓ Se quitó el destacado del producto."
      );
    } else {
      showAdminToast("✓ Producto actualizado correctamente.");
    }

  } catch (error) {
    alert("No se pudo actualizar el producto: " + error.message);
    buttons.forEach(button => button.disabled = false);
  }
}

// CARGAR PRODUCTO PARA EDITAR

function fillProductForm(product) {
  const form = $("#productForm");

  ensureProductFields();

  Object.entries(product).forEach(([key, value]) => {
    if (!form.elements[key]) return;

    const field = form.elements[key];

    if (field.type === "checkbox") {
      field.checked = isTrue(value);
    } else if (key !== "options") {
      field.value = value ?? "";
    }
  });
// Recuperar selección de promociones semanales
form.elements.weekly_promotion.checked =
  isTrue(product.options?.weekly_promotion);
  // Recuperar identificación de Gohan configurable
form.elements.gohan_customizable.checked =
  isTrue(product.options?.gohan_customizable);
  form.elements.custom_roll.checked = isTrue(product.options?.custom_roll);
  const categoryField = form.elements.category;

  if (
    product.category &&
    !Array.from(categoryField.options).some(
      option => option.value === product.category
    )
  ) {
    const option = document.createElement("option");
    option.value = product.category;
    option.textContent = product.category;
    categoryField.appendChild(option);
  }

  categoryField.value = product.category || "";

  const type = product.product_type || "other";
  form.elements.product_type.value = type;

  const options = parseOptions(product.options);
    if (type === "handroll") {
    renderProductHandrollVegetables(
      options.handroll_vegetables || []
    );

    $("#productHandrollCheese").checked =
      options.handroll_cheese ?? false;

    $("#productHandrollNori").checked =
      options.handroll_nori ?? false;
  } else {
    renderProductHandrollVegetables([]);
    $("#productHandrollCheese").checked = false;
    $("#productHandrollNori").checked = false;
  }

  if (type === "promotion") {
    $("#rollsCount").value = Math.max(
      1,
      Number(options.rolls_count || 1)
    );
  } else {
    $("#rollsCount").value = "1";
  }

  syncSauceProductType();
  updateProductRules();

  $("#preview").style.display = product.image ? "block" : "none";
  $("#preview").src = product.image || "";
  $("#imageFile").value = "";

  $("#uploadMsg").textContent = "Editando producto existente.";
  $("#productEditorPanel").open = true;
  $("#productEditorPanel").scrollIntoView({ behavior: "smooth", block: "start" });
}

// La categoría comercial determina el tipo técnico de las salsas.
function syncSauceProductType() {
  const category = $("#productForm")?.elements.category;
  const type = $("#productForm")?.elements.product_type;
  if (!category || !type) return;
  const isSaucesCategory = category.value.trim().toLocaleLowerCase("es-CL") === "salsas y extras";
  if (isSaucesCategory) {
    type.value = "sauce";
    type.dispatchEvent(new Event("change", { bubbles: true }));
  } else if (type.value === "sauce") {
    type.value = "other";
    type.dispatchEvent(new Event("change", { bubbles: true }));
  }
}

$("#productForm")?.elements.category?.addEventListener("change", syncSauceProductType);

// ACCIONES DEL CATÁLOGO

$("#items").addEventListener("click", async event => {
  const button = event.target.closest("button");
  if (!button) return;

  const id = button.dataset.toggleAvailable ||
             button.dataset.toggleFeatured ||
             button.dataset.edit ||
             button.dataset.del;

  if (!id) return;

  const product = products.find(item => String(item.id) === id);
  if (!product) return;

  if (button.dataset.toggleAvailable !== undefined) {
    await updateProduct(product, {
      available: !isTrue(product.available)
    });
    return;
  }

  if (button.dataset.toggleFeatured !== undefined) {
    await updateProduct(product, {
      featured: !isTrue(product.featured)
    });
    return;
  }

  if (button.dataset.edit !== undefined) {
    fillProductForm(product);
    return;
  }

  if (button.dataset.del !== undefined) {
    const confirmed = await confirmAdminAction(
      "¿Estás seguro de que deseas eliminar “" + product.name + "”?",
      "Eliminar producto",
      "Esta acción no se puede deshacer. El producto se quitará del catálogo."
    );
    if (!confirmed) return;

    button.disabled = true;

    try {
      const response = await api(
        "/api/products/" + encodeURIComponent(product.id),
        { method: "DELETE" }
      );

      if (!response.ok) {
        throw new Error(await response.text());
      }

      showAdminToast("✓ Producto eliminado correctamente.");
      await load();

    } catch (error) {
      alert("No se pudo eliminar: " + error.message);
      button.disabled = false;
    }
  }
});


function confirmAdminAction(message, title = "Confirmar acción", description = "") {
  return new Promise(resolve => {
    const overlay = document.createElement("div");
    overlay.setAttribute("role", "presentation");
    Object.assign(overlay.style, {
      position: "fixed", inset: "0", zIndex: "100000",
      display: "flex", alignItems: "center", justifyContent: "center",
      padding: "20px", background: "rgba(8,8,8,.76)",
      backdropFilter: "blur(5px)", WebkitBackdropFilter: "blur(5px)",
      opacity: "0", transition: "opacity .18s ease"
    });

    const dialog = document.createElement("section");
    dialog.setAttribute("role", "alertdialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "ichibanConfirmTitle");
    dialog.setAttribute("aria-describedby", "ichibanConfirmMessage");
    Object.assign(dialog.style, {
      width: "min(440px, 100%)", padding: "28px",
      borderRadius: "20px", background: "linear-gradient(145deg,#24211f,#171615)",
      color: "#f3eee5", border: "1px solid rgba(201,164,92,.48)",
      boxShadow: "0 24px 80px rgba(0,0,0,.5)",
      transform: "translateY(12px) scale(.98)",
      transition: "transform .2s ease", fontFamily: "inherit"
    });

    const icon = document.createElement("div");
    icon.textContent = "!";
    Object.assign(icon.style, {
      width: "46px", height: "46px", display: "grid",
      placeItems: "center", borderRadius: "50%",
      background: "rgba(185,31,43,.16)", border: "1px solid rgba(185,31,43,.55)",
      color: "#f07878", font: "700 25px/1 system-ui", marginBottom: "18px"
    });

    const heading = document.createElement("h2");
    heading.id = "ichibanConfirmTitle";
    heading.textContent = title;
    Object.assign(heading.style, {
      margin: "0 0 10px", color: "#f3eee5",
      fontSize: "21px", lineHeight: "1.25", fontWeight: "750"
    });

    const messageText = document.createElement("p");
    messageText.id = "ichibanConfirmMessage";
    messageText.textContent = message;
    Object.assign(messageText.style, {
      margin: "0", color: "#fff", fontSize: "15px",
      lineHeight: "1.5", overflowWrap: "anywhere"
    });

    const detail = document.createElement("p");
    detail.textContent = description;
    Object.assign(detail.style, {
      margin: "9px 0 0", color: "#b9b1a6", fontSize: "13px", lineHeight: "1.5"
    });

    const actions = document.createElement("div");
    Object.assign(actions.style, {
      display: "flex", justifyContent: "flex-end", gap: "10px",
      marginTop: "26px", flexWrap: "wrap"
    });

    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.textContent = "Cancelar";
    Object.assign(cancel.style, {
      minWidth: "112px", padding: "12px 18px", borderRadius: "11px",
      border: "1px solid #625b52", background: "#302d29",
      color: "#f3eee5", font: "650 14px system-ui", cursor: "pointer"
    });

    const accept = document.createElement("button");
    accept.type = "button";
    accept.textContent = "Sí, eliminar";
    Object.assign(accept.style, {
      minWidth: "124px", padding: "12px 18px", borderRadius: "11px",
      border: "1px solid #d34b52",
      background: "linear-gradient(135deg,#c52b35,#941923)",
      color: "#fff", font: "700 14px system-ui",
      boxShadow: "0 5px 16px rgba(185,31,43,.25)", cursor: "pointer"
    });

    let finished = false;
    const finish = value => {
      if (finished) return;
      finished = true;
      document.removeEventListener("keydown", onKeyDown);
      overlay.style.opacity = "0";
      dialog.style.transform = "translateY(12px) scale(.98)";
      setTimeout(() => overlay.remove(), 190);
      resolve(value);
    };
    const onKeyDown = event => {
      if (event.key === "Escape") finish(false);
      if (event.key === "Enter") finish(true);
    };

    cancel.addEventListener("click", () => finish(false));
    accept.addEventListener("click", () => finish(true));
    overlay.addEventListener("click", event => {
      if (event.target === overlay) finish(false);
    });
    document.addEventListener("keydown", onKeyDown);

    actions.append(cancel, accept);
    dialog.append(icon, heading, messageText);
    if (description) dialog.append(detail);
    dialog.append(actions);
    overlay.append(dialog);
    document.body.append(overlay);
    requestAnimationFrame(() => {
      overlay.style.opacity = "1";
      dialog.style.transform = "translateY(0) scale(1)";
      accept.focus();
    });
  });
}

function showAdminToast(message, type = "success") {
  let toast = document.getElementById("adminSaveToast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "adminSaveToast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  Object.assign(toast.style, {
    position: "fixed", top: "22px", right: "22px", zIndex: "99999",
    maxWidth: "min(420px, calc(100vw - 32px))", padding: "15px 20px",
    borderRadius: "14px",
    background: type === "success" ? "linear-gradient(135deg,#202b25,#31483a)" : "#642d2d",
    color: "#fff", border: "1px solid " + (type === "success" ? "#78a889" : "#d58b8b"),
    boxShadow: "0 12px 35px rgba(0,0,0,.28)", font: "600 14px/1.45 system-ui,sans-serif",
    opacity: "0", transform: "translateY(-8px)",
    transition: "opacity .22s ease, transform .22s ease"
  });
  requestAnimationFrame(() => { toast.style.opacity = "1"; toast.style.transform = "translateY(0)"; });
  clearTimeout(toast._hideTimer);
  toast._hideTimer = setTimeout(() => {
    toast.style.opacity = "0"; toast.style.transform = "translateY(-8px)";
  }, 3200);
}

// CREAR O EDITAR PRODUCTOS

$("#productForm").onsubmit = async event => {
  event.preventDefault();

  const form = event.target;
  const button = form.querySelector('button[type="submit"]');

  button.disabled = true;

  try {
    const data = Object.fromEntries(new FormData(form));

    data.price = Number(data.price);
    data.available = form.elements.available.checked;
    data.featured = form.elements.featured.checked;
    data.product_type = form.elements.product_type.value;

    const rollsCount = Math.max(
      1,
      Math.min(100, Number($("#rollsCount").value) || 1)
    );

    const previousProduct = products.find(product => String(product.id) === String(data.id));
    const previousOptions = parseOptions(previousProduct?.options);
    data.options = {
      ...previousOptions,
      ...buildProductOptions(data.product_type, rollsCount)
    };
    if (previousOptions.catalog_draft && data.price > 0 && data.available) {
      delete data.options.catalog_draft;
      delete data.options.catalog_draft_note;
    }
    if (data.product_type === "handroll") {
  data.options.handroll_vegetables =
    readProductHandrollVegetables();

  data.options.handroll_cheese =
    $("#productHandrollCheese").checked;

  data.options.handroll_nori =
    $("#productHandrollNori").checked;
}
data.options.custom_roll = !!form.elements.custom_roll?.checked;
// Guardar selección de promociones semanales
data.options.weekly_promotion =
  form.elements.weekly_promotion.checked;
// Identificar Gohan configurable
data.options.gohan_customizable =
  form.elements.gohan_customizable.checked;
    const file = $("#imageFile").files[0];

    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        throw new Error("La imagen supera el límite de 5 MB.");
      }

      $("#uploadMsg").textContent = "Subiendo fotografía...";
      data.image = await uploadImage(file);
    } else {
      // Si no se selecciona un archivo nuevo, conservar la fotografía actual.
      data.image = previousProduct?.image || data.image || "";
    }

    const response = await api("/api/products", {
      method: "POST",
      body: JSON.stringify(data)
    });

    if (!response.ok) {
      throw new Error(await response.text());
    }

    form.reset();
    form.elements.id.value = "";
    form.elements.product_type.value = "roll";
    $("#rollsCount").value = "1";
    updateProductRules();

    $("#preview").style.display = "none";
    $("#preview").src = "";
    $("#imageUrl").value = "";
    $("#imageFile").value = "";
    $("#uploadMsg").textContent = "";

    await load();

    showAdminToast("✓ Producto guardado correctamente. Los cambios ya están actualizados.");

  } catch (error) {
    alert(error.message);
  } finally {
    button.disabled = false;
  }
};

// ======================================================
// PANEL DE PEDIDOS Y VENTAS
// ======================================================

function orderStatusLabel(status) {
  return orderStatuses.find(item => item[0] === status)?.[1] || status;
}

function orderDateValue(value) {
  if (!value) return null;

  let dateString = String(value);

  // Las fechas de D1 suelen venir sin zona horaria.
  if (!/[zZ]|[+-]\d{2}:\d{2}$/.test(dateString)) {
    dateString = dateString.replace(" ", "T") + "Z";
  }

  const date = new Date(dateString);
  return Number.isNaN(date.getTime()) ? null : date;
}

function orderDateKey(value) {
  const date = orderDateValue(value);
  if (!date) return "";

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatOrderDate(value) {
  const date = orderDateValue(value);

  if (!date) return "Fecha no disponible";

  return date.toLocaleString("es-CL", {
    dateStyle: "short",
    timeStyle: "short"
  });
}

function orderIsSale(order) {
  return [
    "confirmado",
    "preparando",
    "listo",
    "entregado"
  ].includes(order.status);
}

function getFilteredOrders() {
  return orders;
}

function getLocalDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function renderOrderStats(filteredOrders) {
  const pending = filteredOrders.filter(
    order => order.status === "pendiente"
  ).length;

  const delivery = filteredOrders.filter(
    order => order.fulfillment_method === "delivery"
  ).length;

  const pickup = filteredOrders.filter(
    order => order.fulfillment_method === "pickup"
  ).length;

  const cancelled = filteredOrders.filter(
    order => order.status === "cancelado"
  ).length;

  const salesOrders = filteredOrders.filter(order =>
    orderIsSale(order) &&
    order.total !== null &&
    order.total !== undefined
  );

  const totalSales = list =>
    list.reduce(
      (sum, order) => sum + Number(order.total || 0),
      0
    );

  const deliverySales = salesOrders.filter(
    order => order.fulfillment_method === "delivery"
  );

  const pickupSales = salesOrders.filter(
    order => order.fulfillment_method === "pickup"
  );

  $("#statOrders").textContent = filteredOrders.length;
  $("#statPending").textContent = pending;
  $("#statSales").textContent = money(totalSales(salesOrders));
  $("#statDelivery").textContent = delivery;
  $("#statPickup").textContent = pickup;

  $("#statDeliverySales").textContent =
    money(totalSales(deliverySales));

  $("#statPickupSales").textContent =
    money(totalSales(pickupSales));

  $("#statCancelled").textContent = cancelled;
}


function describeOrderConfig(config) {
  if (!config || typeof config !== "object") return "";

  const details = [];

  const vegetables = config.vegetables || config.vegetableChoices;

  if (Array.isArray(vegetables) && vegetables.length) {
    details.push(
      "Vegetales: " + vegetables.map(item =>
        typeof item === "string"
          ? item
          : item?.vegetable || item?.choice || item?.name || ""
      ).filter(Boolean).join(", ")
    );
  }

  if (config.sauceDistribution && typeof config.sauceDistribution === "object") {
    const distribution = Object.entries(config.sauceDistribution)
      .map(([name, quantity]) => `${name}: ${quantity}`)
      .join(", ");

    if (distribution) details.push("Salsas de cortesía: " + distribution);
  }

  if (config.sauces && typeof config.sauces === "object") {
    const sauces = Object.entries(config.sauces)
      .map(([name, quantity]) => `${name}: ${quantity}`)
      .join(", ");

    if (sauces) details.push("Salsas: " + sauces);
  }

  if (config.chopsticks !== undefined) {
    details.push(
      "Palitos: " +
      (config.chopsticks ? "Sí" : "No")
    );
  }

  if (config.note) {
    details.push("Nota: " + config.note);
  }

  return details.map(item => escapeHTML(item)).join("<br>");
}

function renderOrderItem(item) {
  const name = escapeHTML(item.name || "Producto");
  const quantity = Number(item.quantity || 0);
  const unitPrice = Number(item.unit_price || 0);
  const lineTotal = Number(item.line_total || unitPrice * quantity);

  const configDetails = describeOrderConfig(item.config);

  const paidSauces = Array.isArray(item.paid_sauces)
    ? item.paid_sauces
    : [];

  const paidSaucesHTML = paidSauces.map(sauce => `
    <small>
      Salsa adicional: ${escapeHTML(sauce.name)}
      × ${Number(sauce.quantity || 0)}
      — ${money(sauce.total)}
    </small>
  `).join("");

  return `
    <div class="order-item">
      <strong>
        ${quantity} × ${name}
      </strong>

      <small>
        Precio unitario: ${money(unitPrice)}
        — Total: ${money(lineTotal)}
      </small>

      ${configDetails ? `<small>${configDetails}</small>` : ""}
      ${paidSaucesHTML}
    </div>
  `;
}



function renderOrderCard(order) {
  const id = escapeHTML(order.id || "");
  const shortId = id.slice(0, 8);

  const method = order.fulfillment_method === "delivery"
    ? "Delivery"
    : "Retiro en local";

  const paymentLabels = {
    debit_credit: "Tarjeta de débito / crédito",
    cash: "Efectivo",
    transfer: "Transferencia bancaria"
  };

  const paymentMethod = paymentLabels[order.payment_method]
    || "No informado";

  const address = order.fulfillment_method === "delivery"
    ? `<div class="order-meta">Dirección: ${escapeHTML(order.address || "No registrada")}</div>`
    : "";

  const reference = order.reference
    ? `<div class="order-meta">Referencia: ${escapeHTML(order.reference)}</div>`
    : "";

  const items = Array.isArray(order.items) ? order.items : [];

  const itemsHTML = items.length
    ? items.map(renderOrderItem).join("")
    : '<p>No hay detalle de productos disponible.</p>';

  const deliveryFee = order.delivery_fee === null ||
    order.delivery_fee === undefined
      ? "Por definir"
      : money(order.delivery_fee);

  const total = order.total === null ||
    order.total === undefined
      ? "Por definir"
      : money(order.total);

  const statusOptions = orderStatuses.map(([value, label]) => `
    <option value="${value}" ${order.status === value ? "selected" : ""}>
      ${label}
    </option>
  `).join("");

  const feeValue = order.delivery_fee === null ||
    order.delivery_fee === undefined
      ? ""
      : Number(order.delivery_fee);

  const feeField = order.fulfillment_method === "delivery"
    ? `
      <label>
        Costo delivery ($)
        <input
          type="number"
          min="0"
          step="1"
          data-order-fee="${id}"
          value="${feeValue}"
          placeholder="Ej. 1500"
        >
      </label>
    `
    : `
      <label>
        Costo delivery
        <input type="text" value="$0 (retiro)" disabled>
      </label>
    `;

  return `
    <details class="order-card">

      <summary>
        <div>
          <h3>Pedido #${shortId}</h3>
          <div class="order-meta">${formatOrderDate(order.created_at)}</div>
          <div class="order-meta">${method}</div>
          <div class="order-meta">
            Método de pago: ${paymentMethod}
          </div>
        </div>

        <span class="order-badge">
          ${escapeHTML(orderStatusLabel(order.status))}
        </span>

        <div>
          <strong>Total: ${total}</strong>
          <div class="order-meta">Ver detalle del pedido</div>
        </div>
      </summary>

      <div class="order-header">
        <div>
          <h3>Pedido #${shortId}</h3>
          <div class="order-meta">${formatOrderDate(order.created_at)}</div>
          <div class="order-meta">${method}</div>
          <div class="order-meta">
            <strong>Método de pago:</strong> ${paymentMethod}
          </div>
          ${address}
          ${reference}
        </div>

        <span class="order-badge">
          ${escapeHTML(orderStatusLabel(order.status))}
        </span>
      </div>

      <div class="order-items">
        ${itemsHTML}
      </div>

      <div class="order-totals">
        <div class="order-total-line">
          <span>Subtotal</span>
          <strong>${money(order.subtotal)}</strong>
        </div>

        <div class="order-total-line">
          <span>Delivery</span>
          <strong>${deliveryFee}</strong>
        </div>

        <div class="order-total-line final">
          <span>Total</span>
          <strong>${total}</strong>
        </div>
      </div>

      ${order.status === "pendiente" ? `
        <div style="margin:16px 0;padding:14px;background:#fff8d9;border:1px solid #ead77a;border-radius:12px;">
          <strong style="display:block;margin-bottom:6px;">Pedido pendiente de confirmación</strong>
          <small style="display:block;margin-bottom:12px;">Revisa los productos y confirma cuando estés listo. La comanda se imprimirá una sola vez.</small>
          <button
            type="button"
            class="btn btn-red"
            data-confirm-print="${id}"
            style="display:block;width:100%;min-height:54px;font-size:16px;font-weight:800;touch-action:manipulation;"
          >
            CONFIRMAR E IMPRIMIR
          </button>
        </div>
      ` : ""}
      <div class="order-actions">
        <label>
          Estado del pedido
          <select data-order-status="${id}">
            ${statusOptions}
          </select>
        </label>

        ${feeField}

        <button
          type="button"
          class="btn btn-red"
          data-save-order="${id}"
          style="min-height:46px;touch-action:manipulation;"
        >
          Guardar cambios
        </button>
      </div>

    </details>
  `;
}


function renderOrders() {
  const container = $("#ordersList");
  if (!container) return;

  const filteredOrders = getFilteredOrders();

  renderOrderStats(filteredOrders);

  if (!filteredOrders.length) {
    container.innerHTML = `
      <div class="order-empty">
        No hay pedidos registrados para el día seleccionado.
      </div>
    `;
    return;
  }

  container.innerHTML = filteredOrders
    .map(renderOrderCard)
    .join("");
}

async function loadOrders() {
  const message = $("#ordersMessage");
  const dateField = $("#ordersDate");
  const dateMode = $("#ordersDateMode")?.value || "day";

  if (message) {
    message.textContent = "Cargando pedidos...";
  }

  try {
    let startDate;
    let endDate;

    if (dateMode === "day") {

      if (dateField && !dateField.value) {
        dateField.value = getLocalDateKey(new Date());
      }

      const selectedDate = dateField?.value;

      if (!selectedDate) {
        throw new Error("Debes seleccionar una fecha.");
      }

      const [year, month, day] = selectedDate.split("-").map(Number);

      startDate = new Date(year, month - 1, day);
      endDate = new Date(year, month - 1, day + 1);

    } else {

      const from = $("#ordersDateFrom")?.value || "";
      const to = $("#ordersDateTo")?.value || "";

      if (!from || !to) {
        throw new Error("Debes seleccionar las dos fechas del período.");
      }

      if (from > to) {
        throw new Error("La fecha inicial no puede ser posterior a la fecha final.");
      }

      const [yearFrom, monthFrom, dayFrom] = from.split("-").map(Number);
      const [yearTo, monthTo, dayTo] = to.split("-").map(Number);

      startDate = new Date(yearFrom, monthFrom - 1, dayFrom);
      endDate = new Date(yearTo, monthTo - 1, dayTo + 1);
    }

    const start = startDate.toISOString().slice(0, 19).replace("T", " ");
    const end = endDate.toISOString().slice(0, 19).replace("T", " ");

    const params = new URLSearchParams({
      start,
      end
    });

    const response = await api("/api/orders?" + params.toString());

    if (!response.ok) {
      throw new Error(
        `Error ${response.status}: ${await response.text()}`
      );
    }

    orders = await response.json();

    renderOrders();

    if (message) {
      if (dateMode === "day") {
        message.textContent =
          `${orders.length} pedido(s) para el ${startDate.toLocaleDateString("es-CL")}.`;
      } else {
        const lastDate = new Date(
          endDate.getFullYear(),
          endDate.getMonth(),
          endDate.getDate() - 1
        );

        message.textContent =
          `${orders.length} pedido(s) entre el ${startDate.toLocaleDateString("es-CL")} y el ${lastDate.toLocaleDateString("es-CL")}.`;
      }
    }

  } catch (error) {
    if (message) {
      message.textContent = error.message;
    }

    throw error;
  }
}

async function confirmAndPrintOrder(orderId, button) {
  const order = orders.find(item => String(item.id) === String(orderId));
  if (!order || order.status !== "pendiente") {
    alert("Este pedido ya no está pendiente de confirmación.");
    return;
  }

  let deliveryFee = 0;
  if (order.fulfillment_method === "delivery") {
    const feeField = document.querySelector(
      `[data-order-fee="${CSS.escape(orderId)}"]`
    );
    const currentFee = feeField?.value?.trim() || "";
    const answer = currentFee !== ""
      ? currentFee
      : prompt("Ingresa el costo de delivery en pesos chilenos:");

    if (answer === null) return;
    deliveryFee = Number(answer);
    if (!Number.isSafeInteger(deliveryFee) || deliveryFee < 0) {
      alert("Ingresa un costo de delivery válido, igual o mayor a cero.");
      return;
    }
    if (feeField) feeField.value = String(deliveryFee);
  }

  const originalText = button.textContent;
  button.disabled = true;
  button.textContent = "CONFIRMANDO...";
  try {
    const response = await api("/api/orders/confirm-admin", {
      method: "POST",
      body: JSON.stringify({ id: orderId, delivery_fee: deliveryFee })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(result.error || "No se pudo confirmar el pedido.");
    }
    await loadOrders();
    alert("Pedido confirmado. La comanda fue enviada a la impresora.");
  } catch (error) {
    alert(error.message);
    button.disabled = false;
    button.textContent = originalText;
  }
}

async function saveOrder(orderId) {
  const order = orders.find(item => String(item.id) === orderId);

  if (!order) {
    alert("No se encontró el pedido.");
    return;
  }

  const statusField = document.querySelector(
    `[data-order-status="${CSS.escape(orderId)}"]`
  );

  const feeField = document.querySelector(
    `[data-order-fee="${CSS.escape(orderId)}"]`
  );

  if (!statusField) return;

  const status = statusField.value;

  let deliveryFee = null;

  if (order.fulfillment_method === "pickup") {
    deliveryFee = 0;
  } else if (feeField && feeField.value.trim() !== "") {
    deliveryFee = Number(feeField.value);
  } else if (
    status !== "pendiente" &&
    status !== "cancelado"
  ) {
    const answer = prompt(
      "Ingresa el costo de delivery en pesos chilenos:"
    );

    if (answer === null) return;

    deliveryFee = Number(answer);
  }

  if (
    deliveryFee !== null &&
    (!Number.isSafeInteger(deliveryFee) || deliveryFee < 0)
  ) {
    alert("El costo de delivery debe ser un número válido igual o mayor a cero.");
    return;
  }

  if (
    order.fulfillment_method === "delivery" &&
    status !== "pendiente" &&
    status !== "cancelado" &&
    deliveryFee === null
  ) {
    alert("Debes ingresar el costo de delivery antes de confirmar el pedido.");
    return;
  }

  const button = document.querySelector(
    `[data-save-order="${CSS.escape(orderId)}"]`
  );

  if (button) {
    button.disabled = true;
    button.textContent = "Guardando...";
  }

  try {
    const response = await api("/api/orders", {
      method: "PATCH",
      body: JSON.stringify({
        id: orderId,
        status,
        delivery_fee: deliveryFee
      })
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        result.error || "No se pudo actualizar el pedido."
      );
    }

    await loadOrders();

    alert("Pedido actualizado correctamente.");

  } catch (error) {
    alert(error.message);

    if (button) {
      button.disabled = false;
      button.textContent = "Guardar cambios";
    }
  }
}

// FILTROS Y ACTUALIZACIÓN DE PEDIDOS

// Cambiar entre consulta diaria y consulta por período.
function updateOrdersDateMode() {
  const mode = $("#ordersDateMode")?.value || "day";

  const singleDate = $("#ordersSingleDate");
  const dateRange = $("#ordersDateRange");

  if (singleDate) {
    singleDate.hidden = mode !== "day";
  }

  if (dateRange) {
    dateRange.hidden = mode !== "range";
  }
}

// Cambio de modalidad.
$("#ordersDateMode")?.addEventListener("change", async () => {
  updateOrdersDateMode();

  try {
    await loadOrders();
  } catch (error) {
    alert(error.message);
  }
});

// Cambio de fecha individual.
$("#ordersDate")?.addEventListener("change", async () => {
  try {
    await loadOrders();
  } catch (error) {
    alert(error.message);
  }
});

// Cambio de fechas del período.
["ordersDateFrom", "ordersDateTo"].forEach(id => {
  $("#" + id)?.addEventListener("change", async () => {
    if (
      $("#ordersDateFrom")?.value &&
      $("#ordersDateTo")?.value
    ) {
      try {
        await loadOrders();
      } catch (error) {
        alert(error.message);
      }
    }
  });
});

// Botones para consultar los últimos 3 o 6 meses.
document.querySelectorAll("[data-period]").forEach(button => {
  button.addEventListener("click", async () => {
    const months = Number(button.dataset.period);
    const today = new Date();

    const from = new Date(
      today.getFullYear(),
      today.getMonth() - months,
      1
    );

    const lastDay = new Date(
      from.getFullYear(),
      from.getMonth() + 1,
      0
    ).getDate();

    from.setDate(Math.min(today.getDate(), lastDay));

    $("#ordersDateMode").value = "range";
    $("#ordersDateFrom").value = getLocalDateKey(from);
    $("#ordersDateTo").value = getLocalDateKey(today);

    updateOrdersDateMode();

    try {
      await loadOrders();
    } catch (error) {
      alert(error.message);
    }
  });
});

// Mostrar la modalidad inicial.
updateOrdersDateMode();

$("#refreshOrders")?.addEventListener("click", async () => {
  const button = $("#refreshOrders");
  button.disabled = true;
  button.textContent = "Actualizando...";

  try {
    await loadOrders();
  } catch (error) {
    alert(error.message);
  } finally {
    button.disabled = false;
    button.textContent = "Actualizar pedidos";
  }
});

$("#ordersList")?.addEventListener("click", event => {
  const confirmButton = event.target.closest("[data-confirm-print]");
  if (confirmButton) {
    confirmAndPrintOrder(confirmButton.dataset.confirmPrint, confirmButton);
    return;
  }

  const button = event.target.closest("[data-save-order]");
  if (!button) return;

  saveOrder(button.dataset.saveOrder);
});

// PREVISUALIZACIÓN DE IMÁGENES

ensureProductFields();

previewFile("logoFile", "logoPreview");
previewFile("mobileLogoFile", "mobileLogoPreview");
previewFile("heroFile", "heroPreview");
previewFile("imageFile", "preview");

// ======================================
// CONFIGURACIÓN ADMINISTRABLE DEL GOHAN
// ======================================

let gohanConfig = {
  vegetables: [
    { name: "Palta", active: true },
    { name: "Cebollín", active: true },
    { name: "Maíz", active: true },
    { name: "Lechuga", active: true },
    { name: "Pimentón", active: true },
    { name: "Cebolla morada", active: true }
  ],
  proteins: [
    { name: "POLLO", surcharge: 0, active: true },
    { name: "POLLO FURAY", surcharge: 0, active: true },
    { name: "POLLO TERIYAKI", surcharge: 0, active: true },
    { name: "CAMARÓN", surcharge: 0, active: true },
    { name: "CAMARÓN FURAY", surcharge: 0, active: true },
    { name: "SALMÓN", surcharge: 1000, active: true }
  ],
  max_vegetables: 3,
  max_proteins: 1
};

function normalizeGohanConfig(value) {
  try {
    const saved = typeof value === "string"
      ? JSON.parse(value || "{}")
      : (value || {});

    return {
      vegetables: Array.isArray(saved.vegetables)
        ? saved.vegetables
        : gohanConfig.vegetables,

      proteins: Array.isArray(saved.proteins)
        ? saved.proteins
        : gohanConfig.proteins,

      max_vegetables: 3,
      max_proteins: 1
    };
  } catch {
    return {
      vegetables: [...gohanConfig.vegetables],
      proteins: [...gohanConfig.proteins],
      max_vegetables: 3,
      max_proteins: 1
    };
  }
}

function renderGohanConfig() {
  const vegetablesContainer = $("#gohanVegetables");
  const proteinsContainer = $("#gohanProteins");

  if (!vegetablesContainer || !proteinsContainer) return;

  vegetablesContainer.innerHTML = gohanConfig.vegetables.map((item, index) => `
    <div class="gohan-admin-row">
      <input
        type="text"
        class="gohan-vegetable-name"
        data-index="${index}"
        value="${String(item.name || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")}"
        placeholder="Nombre del vegetal"
      >
      <label>
        <input
          type="checkbox"
          class="gohan-vegetable-active"
          data-index="${index}"
          ${item.active !== false ? "checked" : ""}
        >
        Activo
      </label>
      <button type="button" class="gohan-remove-vegetable" data-index="${index}">
        Eliminar
      </button>
    </div>
  `).join("");

  proteinsContainer.innerHTML = gohanConfig.proteins.map((item, index) => `
    <div class="gohan-admin-row">
      <input
        type="text"
        class="gohan-protein-name"
        data-index="${index}"
        value="${String(item.name || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")}"
        placeholder="Nombre de la proteína"
      >
      <input
        type="number"
        class="gohan-protein-price"
        data-index="${index}"
        min="0"
        step="100"
        value="${Number(item.surcharge || 0)}"
        placeholder="Recargo"
        title="Recargo adicional en pesos"
      >
      <label>
        <input
          type="checkbox"
          class="gohan-protein-active"
          data-index="${index}"
          ${item.active !== false ? "checked" : ""}
        >
        Activo
      </label>
      <button type="button" class="gohan-remove-protein" data-index="${index}">
        Eliminar
      </button>
    </div>
  `).join("");
}

function readGohanConfig() {
  const vegetables = Array.from(
    document.querySelectorAll(".gohan-vegetable-name")
  ).map((input, index) => ({
    name: input.value.trim(),
    active: document.querySelector(
      `.gohan-vegetable-active[data-index="${index}"]`
    )?.checked === true
  })).filter(item => item.name);

  const proteins = Array.from(
    document.querySelectorAll(".gohan-protein-name")
  ).map((input, index) => ({
    name: input.value.trim(),
    surcharge: Math.max(0, Number(
      document.querySelector(
        `.gohan-protein-price[data-index="${index}"]`
      )?.value || 0
    )),
    active: document.querySelector(
      `.gohan-protein-active[data-index="${index}"]`
    )?.checked === true
  })).filter(item => item.name);

  return {
    vegetables,
    proteins,
    max_vegetables: 3,
    max_proteins: 1
  };
}

// Agregar vegetal
$("#addGohanVegetable")?.addEventListener("click", () => {
  gohanConfig = readGohanConfig();
  gohanConfig.vegetables.push({
    name: "",
    active: true
  });
  renderGohanConfig();
});

// Agregar proteína
$("#addGohanProtein")?.addEventListener("click", () => {
  gohanConfig = readGohanConfig();
  gohanConfig.proteins.push({
    name: "",
    surcharge: 0,
    active: true
  });
  renderGohanConfig();
});

// Eliminar ingredientes
document.addEventListener("click", event => {
  const removeVegetable = event.target.closest(".gohan-remove-vegetable");
  const removeProtein = event.target.closest(".gohan-remove-protein");

  if (removeVegetable) {
    gohanConfig = readGohanConfig();
    gohanConfig.vegetables.splice(
      Number(removeVegetable.dataset.index), 1
    );
    renderGohanConfig();
  }

  if (removeProtein) {
    gohanConfig = readGohanConfig();
    gohanConfig.proteins.splice(
      Number(removeProtein.dataset.index), 1
    );
    renderGohanConfig();
  }
});

// Guardar configuración
$("#saveGohanConfig")?.addEventListener("click", async () => {
  const config = readGohanConfig();

  if (!config.vegetables.length || !config.proteins.length) {
    alert("Debes mantener al menos un vegetal y una proteína.");
    return;
  }

  const data = {
    ...settings,
    gohan_config: JSON.stringify(config)
  };

  try {
    const response = await fetch("/api/settings", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify(data)
    });

    if (!response.ok) {
      throw new Error(await response.text());
    }

    gohanConfig = config;
    settings = {
      ...settings,
      gohan_config: JSON.stringify(config)
    };

    alert("Configuración del Gohan guardada correctamente.");

  } catch (error) {
    alert("No se pudo guardar la configuración: " + error.message);
  }
});

// ========================================
// CONFIGURACIÓN DE ARMA TU ROLL CLÁSICO
// ========================================

const defaultCustomRollConfig = {
  coverings: [
    { name: "Panko (frito)", surcharge: 0, active: true },
    { name: "Sésamo", surcharge: 0, active: true },
    { name: "Palta", surcharge: 0, active: true },
    { name: "Jamón serrano", surcharge: 1000, active: true },
    { name: "Salmón", surcharge: 1000, active: true },
    { name: "Masago", surcharge: 0, active: true }
  ],
  proteins: [
    { name: "Pollo furay", surcharge: 0, active: true },
    { name: "Pollo teriyaki", surcharge: 0, active: true },
    { name: "Kanikama", surcharge: 0, active: true },
    { name: "Camarón", surcharge: 0, active: true },
    { name: "Salmón", surcharge: 1000, active: true },
    { name: "Camarón furay", surcharge: 0, active: true }
  ],
  vegetables: [
    { name: "Cebollín", surcharge: 0, active: true },
    { name: "Palta", surcharge: 0, active: true },
    { name: "Pimentón", surcharge: 0, active: true },
    { name: "Choclito baby", surcharge: 0, active: true }
  ]
};

let customRollConfig = JSON.parse(JSON.stringify(defaultCustomRollConfig));

function normalizeCustomRollConfig(value) {
  try {
    if (typeof value === "string") value = JSON.parse(value);
    if (!value || typeof value !== "object") value = {};

    const normalizeList = (list, defaults) => {
      if (!Array.isArray(list)) return JSON.parse(JSON.stringify(defaults));

      return list.map(item => ({
        name: String(item.name || ""),
        surcharge: Math.max(0, Number(item.surcharge) || 0),
        active: item.active !== false
      }));
    };

    return {
      coverings: normalizeList(value.coverings, defaultCustomRollConfig.coverings),
      proteins: normalizeList(value.proteins, defaultCustomRollConfig.proteins),
      vegetables: normalizeList(value.vegetables, defaultCustomRollConfig.vegetables)
    };
  } catch {
    return JSON.parse(JSON.stringify(defaultCustomRollConfig));
  }
}

function escapeCustomRollHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function renderCustomRollConfig() {
  const sections = [
    ["coverings", "customRollCoverings"],
    ["proteins", "customRollProteins"],
    ["vegetables", "customRollVegetables"]
  ];

  sections.forEach(([type, containerId]) => {
    const container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = customRollConfig[type].map((item, index) => `
      <div class="custom-roll-row" data-index="${index}"
        style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:10px 0;padding:10px;border:1px solid #ddd;border-radius:8px;">

        <input class="custom-roll-name"
          type="text"
          value="${escapeCustomRollHTML(item.name)}"
          placeholder="Nombre del ingrediente"
          style="flex:2;min-width:150px;padding:9px;">

        <input class="custom-roll-surcharge"
          type="number"
          min="0"
          step="100"
          value="${item.surcharge}"
          title="Recargo en pesos"
          style="width:115px;padding:9px;">

        <label style="display:flex;align-items:center;gap:5px;">
          <input class="custom-roll-active" type="checkbox"
            ${item.active ? "checked" : ""}>
          Activo
        </label>

        <button type="button" class="custom-roll-delete"
          data-type="${type}" data-index="${index}">
          Eliminar
        </button>
      </div>
    `).join("");
  });
}

function readCustomRollConfig() {
  const result = {};

  const sections = [
    ["coverings", "customRollCoverings"],
    ["proteins", "customRollProteins"],
    ["vegetables", "customRollVegetables"]
  ];

  sections.forEach(([type, containerId]) => {
    const container = document.getElementById(containerId);

    result[type] = Array.from(
      container.querySelectorAll(".custom-roll-row")
    ).map(row => ({
      name: row.querySelector(".custom-roll-name").value.trim(),
      surcharge: Math.max(
        0,
        Number(row.querySelector(".custom-roll-surcharge").value) || 0
      ),
      active: row.querySelector(".custom-roll-active").checked
    })).filter(item => item.name);
  });

  return result;
}

[
  ["addCustomRollCovering", "coverings"],
  ["addCustomRollProtein", "proteins"],
  ["addCustomRollVegetable", "vegetables"]
].forEach(([buttonId, type]) => {
  const button = document.getElementById(buttonId);

  if (button) {
    button.addEventListener("click", () => {
      customRollConfig[type].push({
        name: "",
        surcharge: 0,
        active: true
      });

      renderCustomRollConfig();
    });
  }
});

document.addEventListener("click", event => {
  const button = event.target.closest(".custom-roll-delete");
  if (!button) return;

  const type = button.dataset.type;
  const index = Number(button.dataset.index);

  if (!customRollConfig[type]) return;

  customRollConfig[type].splice(index, 1);
  renderCustomRollConfig();
});


const saveCustomRollButton = document.getElementById("saveCustomRollConfig");

if (saveCustomRollButton) {
  saveCustomRollButton.addEventListener("click", async () => {
    const config = readCustomRollConfig();

    if (
      !config.coverings.length ||
      !config.proteins.length ||
      !config.vegetables.length
    ) {
      alert("Debes mantener al menos una opción en cada grupo.");
      return;
    }

    const data = {
      ...settings,
      custom_roll_config: JSON.stringify(config)
    };

    try {
      saveCustomRollButton.disabled = true;
      saveCustomRollButton.textContent = "Guardando...";

      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify(data)
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      customRollConfig = config;
      settings = {
        ...settings,
        custom_roll_config: JSON.stringify(config)
      };

      alert("Configuración de Arma tu Roll guardada correctamente.");

    } catch (error) {
      alert("No se pudo guardar la configuración: " + error.message);
    } finally {
      saveCustomRollButton.disabled = false;
      saveCustomRollButton.textContent =
        "Guardar configuración de Arma tu Roll";
    }
  });
}


const openFormBtn = document.getElementById("openFormBtn");
const closeFormBtn = document.getElementById("closeFormBtn");
const createTableModal = document.getElementById("createTableModal");
const createTableForm = document.getElementById("createTableForm");
const fieldsContainer = document.getElementById("fieldsContainer");
const addFieldLink = document.getElementById("addFieldLink");
const tableList = document.getElementById("tableList");
const tablePreview = document.getElementById("tablePreview");
const dataTable = document.getElementById("dataTable");
const insertRecordBtn = document.getElementById("insertRecordBtn");
const addRecordModal = document.getElementById("addRecordModal");
const closeRecordModalBtn = document.getElementById("closeRecordModalBtn");
const addRecordForm = document.getElementById("addRecordForm");
const recordFieldsContainer = document.getElementById("recordFieldsContainer");
const recordFormError = document.getElementById("recordFormError");
const formError = document.getElementById("formError");
const tableNameInput = document.getElementById("tableName");

const API_BASE_URL = "http://localhost:3000/api/tables";
const FIELD_TYPES = ["STRING", "INTEGER", "BOOLEAN", "JSON", "DOUBLE"];
let tables = [];
let currentTable = null;

function closeAllTypeDropdowns(exceptDropdown = null) {
  document.querySelectorAll(".type-dropdown").forEach((dropdown) => {
    if (dropdown !== exceptDropdown) {
      dropdown.classList.add("hidden");
    }
  });
}

function attachTypeDropdownListeners(wrapper) {
  const input = wrapper.querySelector(".field-type-input");
  const dropdown = wrapper.querySelector(".type-dropdown");

  input.addEventListener("click", (event) => {
    event.stopPropagation();
    const isHidden = dropdown.classList.contains("hidden");
    closeAllTypeDropdowns(dropdown);
    dropdown.classList.toggle("hidden", !isHidden);
  });

  dropdown.querySelectorAll("li").forEach((option) => {
    option.addEventListener("click", (event) => {
      event.stopPropagation();
      input.value = option.dataset.value;
      dropdown.classList.add("hidden");
    });
  });
}

function openForm() {
  closeRecordModal();
  tablePreview.classList.add("hidden");
  createTableModal.classList.remove("hidden");
  createTableModal.setAttribute("aria-hidden", "false");
  hideError();
  tableNameInput.focus();
}

function closeForm() {
  closeAllTypeDropdowns();
  createTableModal.classList.add("hidden");
  createTableModal.setAttribute("aria-hidden", "true");
  hideError();
}

function showError(message) {
  formError.textContent = message;
  formError.classList.remove("hidden");
}

function hideError() {
  formError.textContent = "";
  formError.classList.add("hidden");
}

function createFieldRow() {
  const row = document.createElement("div");
  row.className = "field-row";

  const nameInput = document.createElement("input");
  nameInput.type = "text";
  nameInput.name = "fieldName[]";
  nameInput.className = "field-name-input";
  nameInput.placeholder = "Field name";
  nameInput.required = true;

  const typeWrapper = document.createElement("div");
  typeWrapper.className = "type-select-wrapper";

  const typeInput = document.createElement("input");
  typeInput.type = "text";
  typeInput.name = "fieldType[]";
  typeInput.className = "field-type-input";
  typeInput.placeholder = "Type";
  typeInput.readOnly = true;
  typeInput.required = true;

  const dropdown = document.createElement("ul");
  dropdown.className = "type-dropdown hidden";
  dropdown.setAttribute("role", "listbox");

  FIELD_TYPES.forEach((type) => {
    const li = document.createElement("li");
    li.dataset.value = type;
    li.setAttribute("role", "option");
    li.textContent = type;
    dropdown.appendChild(li);
  });

  typeWrapper.appendChild(typeInput);
  typeWrapper.appendChild(dropdown);
  attachTypeDropdownListeners(typeWrapper);

  row.appendChild(nameInput);
  row.appendChild(typeWrapper);

  return row;
}

function resetForm() {
  createTableForm.reset();
  fieldsContainer.innerHTML = "";
  fieldsContainer.appendChild(createFieldRow());
  hideError();
}

function renderSidebarTables(activeIndex = -1) {
  tableList.innerHTML = "";

  tables.forEach((table, index) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `table-list-item${index === activeIndex ? " active" : ""}`;
    btn.textContent = table.name;
    btn.addEventListener("click", async () => {
      closeForm();
      renderSidebarTables(index);
      await openTableView(table);
    });
    tableList.appendChild(btn);
  });
}

async function openTableView(table) {
  currentTable = table;
  closeRecordModal();
  let records = [];
  try {
    const response = await axios.get(
      `${API_BASE_URL}/${encodeURIComponent(table.name)}/records`
    );
    records = response.data.records || [];
  } catch (error) {
    console.error("Failed to load records:", error);
  }
  renderTablePreview(table, records);
}

function hideRecordError() {
  recordFormError.textContent = "";
  recordFormError.classList.add("hidden");
}

function showRecordError(message) {
  recordFormError.textContent = message;
  recordFormError.classList.remove("hidden");
}

function openRecordModal() {
  if (!currentTable) return;

  recordFieldsContainer.innerHTML = "";
  hideRecordError();

  const editableFields = currentTable.fields.filter(
    (field) =>
      !["id", "created_at", "updated_at"].includes(field.name.toLowerCase())
  );

  editableFields.forEach((field) => {
    const input = document.createElement("input");
    input.type = "text";
    input.name = field.name;
    input.className = "record-field-input";
    input.placeholder = field.name;
    recordFieldsContainer.appendChild(input);
  });

  addRecordModal.classList.remove("hidden");
  addRecordModal.setAttribute("aria-hidden", "false");

  const firstInput = recordFieldsContainer.querySelector(".record-field-input");
  if (firstInput) {
    firstInput.focus();
  }
}

function closeRecordModal() {
  addRecordModal.classList.add("hidden");
  addRecordModal.setAttribute("aria-hidden", "true");
  hideRecordError();
}

function renderTablePreview(table, records = []) {
  dataTable.innerHTML = "";

  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");

  table.fields.forEach((field) => {
    const th = document.createElement("th");
    th.textContent = field.name;
    headerRow.appendChild(th);
  });

  const actionTh = document.createElement("th");
  actionTh.className = "action-col-header";
  headerRow.appendChild(actionTh);

  thead.appendChild(headerRow);

  const tbody = document.createElement("tbody");
  records.forEach((record) => {
    const tr = document.createElement("tr");
    table.fields.forEach((field) => {
      const td = document.createElement("td");
      const value = record[field.name];
      td.textContent = value === null || value === undefined ? "" : String(value);
      tr.appendChild(td);
    });

    const actionTd = document.createElement("td");
    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "delete-record-btn";
    deleteBtn.textContent = "Delete";
    deleteBtn.addEventListener("click", async () => {
      if (record.id === undefined || record.id === null) {
        alert("Cannot delete record without an id.");
        return;
      }

      try {
        await axios.delete(
          `${API_BASE_URL}/${encodeURIComponent(table.name)}/records/${encodeURIComponent(record.id)}`
        );
        await openTableView(table);
      } catch (error) {
        const message =
          error.response?.data?.error ||
          error.message ||
          "Failed to delete record.";
        alert(message);
      }
    });

    actionTd.appendChild(deleteBtn);
    tr.appendChild(actionTd);
    tbody.appendChild(tr);
  });

  dataTable.appendChild(thead);
  dataTable.appendChild(tbody);
  tablePreview.classList.remove("hidden");
}

async function loadTables(selectedTableName = null) {
  try {
    const response = await axios.get(API_BASE_URL);
    tables = response.data.tables || [];
    const activeIndex = selectedTableName
      ? tables.findIndex((t) => t.name === selectedTableName)
      : -1;
    renderSidebarTables(activeIndex);
    if (activeIndex !== -1) {
      await openTableView(tables[activeIndex]);
    }
  } catch (error) {
    console.error("Failed to load tables:", error);
  }
}

document.querySelectorAll(".type-select-wrapper").forEach(attachTypeDropdownListeners);
document.addEventListener("click", () => closeAllTypeDropdowns());

openFormBtn.addEventListener("click", openForm);
closeFormBtn.addEventListener("click", closeForm);
insertRecordBtn.addEventListener("click", openRecordModal);
closeRecordModalBtn.addEventListener("click", closeRecordModal);

addRecordForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!currentTable) return;
  hideRecordError();

  const data = {};
  const inputs = recordFieldsContainer.querySelectorAll(".record-field-input");
  inputs.forEach((input) => {
    data[input.name] = input.value;
  });

  try {
    await axios.post(
      `${API_BASE_URL}/${encodeURIComponent(currentTable.name)}/records`,
      { data }
    );
    closeRecordModal();
    await openTableView(currentTable);
  } catch (error) {
    const message =
      error.response?.data?.error ||
      error.message ||
      "Failed to add record.";
    showRecordError(message);
  }
});

addFieldLink.addEventListener("click", (event) => {
  event.preventDefault();
  const newRow = createFieldRow();
  fieldsContainer.appendChild(newRow);
  newRow.querySelector(".field-name-input").focus();
});

createTableForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  hideError();

  const tableName = tableNameInput.value.trim();
  if (!tableName) {
    showError("Please enter a table name.");
    tableNameInput.focus();
    return;
  }

  const rows = Array.from(fieldsContainer.querySelectorAll(".field-row"));
  const fields = [];

  for (const row of rows) {
    const fieldName = row.querySelector(".field-name-input").value.trim();
    const fieldType = row.querySelector(".field-type-input").value.trim();

    if (!fieldName || !fieldType) {
      showError("Please fill in both field name and type for every row.");
      return;
    }

    fields.push({ name: fieldName, type: fieldType });
  }

  try {
    const response = await axios.post(API_BASE_URL, { tableName, fields });
    alert(response.data.message || "Table create successfully");

    resetForm();
    closeForm();
    await loadTables(tableName);
  } catch (error) {
    const message =
      error.response?.data?.error ||
      error.message ||
      "Failed to create table.";
    showError(message);
  }
});

loadTables();

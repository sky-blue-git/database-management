const { DataTypes, Sequelize, QueryTypes } = require("sequelize");
const db = require("../utils/db");

const TYPE_MAP = {
  STRING: DataTypes.STRING,
  INTEGER: DataTypes.INTEGER,
  BOOLEAN: DataTypes.BOOLEAN,
  JSON: DataTypes.JSON,
  DOUBLE: DataTypes.DOUBLE,
};

const VALID_IDENTIFIER = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

const TIMESTAMP_COLUMNS = {
  created_at: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
  },
  updated_at: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: Sequelize.literal(
      "CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"
    ),
  },
};

async function ensureTimestampColumns(tableName, existingDescription) {
  const queryInterface = db.getQueryInterface();
  const colsLower = new Set(
    Object.keys(existingDescription).map((col) => col.toLowerCase())
  );

  let updated = false;
  for (const [colName, colDef] of Object.entries(TIMESTAMP_COLUMNS)) {
    if (!colsLower.has(colName)) {
      await queryInterface.addColumn(tableName, colName, colDef);
      updated = true;
    }
  }

  return updated ? queryInterface.describeTable(tableName) : existingDescription;
}

async function createDynamicTable(tableName, fields) {
  const queryInterface = db.getQueryInterface();

  const exists = await queryInterface.tableExists(tableName);
  if (exists) {
    const err = new Error(`Table "${tableName}" already exists.`);
    err.statusCode = 409;
    throw err;
  }

  const attributes = {};
  const hasId = fields.some((field) => field.name.toLowerCase() === "id");

  if (!hasId) {
    attributes.id = {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
      allowNull: false,
    };
  }

  for (const field of fields) {
    attributes[field.name] = {
      type: TYPE_MAP[field.type],
      allowNull: true,
    };
  }

  for (const [colName, colDef] of Object.entries(TIMESTAMP_COLUMNS)) {
    const existsInFields = fields.some(
      (field) => field.name.toLowerCase() === colName
    );
    if (!existsInFields) {
      attributes[colName] = colDef;
    }
  }

  await queryInterface.createTable(tableName, attributes);
}

async function getAllTablesWithSchemas() {
  const queryInterface = db.getQueryInterface();
  const tableNames = await queryInterface.showAllTables();

  const result = [];
  for (const name of tableNames) {
    let description = await queryInterface.describeTable(name);
    description = await ensureTimestampColumns(name, description);
    const fields = Object.entries(description)
      .filter(([colName]) => colName.toLowerCase() !== "id")
      .map(([colName, meta]) => ({
        name: colName,
        type: meta.type,
      }));
    result.push({ name, fields });
  }

  return result;
}

async function getTableRecords(tableName) {
  const queryInterface = db.getQueryInterface();
  const exists = await queryInterface.tableExists(tableName);
  if (!exists) {
    const err = new Error(`Table "${tableName}" does not exist.`);
    err.statusCode = 404;
    throw err;
  }

  const escapedTable = queryInterface.quoteIdentifier(tableName);
  const rows = await db.query(`SELECT * FROM ${escapedTable}`, {
    type: QueryTypes.SELECT,
  });
  return rows;
}

function coerceColumnValue(rawValue, columnMeta) {
  if (rawValue === undefined || rawValue === null) {
    return null;
  }

  const strValue = typeof rawValue === "string" ? rawValue.trim() : String(rawValue);
  if (strValue === "") {
    return null;
  }

  const sqlType = (columnMeta.type || "").toUpperCase();

  if (sqlType.startsWith("INT") || sqlType.startsWith("BIGINT") || sqlType.startsWith("SMALLINT")) {
    const num = Number(strValue);
    if (!Number.isInteger(num)) {
      const err = new Error(`Value "${strValue}" is not a valid integer.`);
      err.statusCode = 400;
      throw err;
    }
    return num;
  }

  if (sqlType.startsWith("DOUBLE") || sqlType.startsWith("FLOAT") || sqlType.startsWith("DECIMAL")) {
    const num = Number(strValue);
    if (Number.isNaN(num)) {
      const err = new Error(`Value "${strValue}" is not a valid number.`);
      err.statusCode = 400;
      throw err;
    }
    return num;
  }

  if (sqlType === "TINYINT(1)" || sqlType.startsWith("BOOL")) {
    const lower = strValue.toLowerCase();
    if (lower === "true" || lower === "1") return 1;
    if (lower === "false" || lower === "0") return 0;
    const err = new Error(`Value "${strValue}" must be true/false or 1/0.`);
    err.statusCode = 400;
    throw err;
  }

  if (sqlType.startsWith("JSON")) {
    try {
      const parsed = typeof rawValue === "string" ? JSON.parse(strValue) : rawValue;
      return JSON.stringify(parsed);
    } catch {
      const err = new Error(`Value "${strValue}" is not valid JSON.`);
      err.statusCode = 400;
      throw err;
    }
  }

  return typeof rawValue === "string" ? rawValue : String(rawValue);
}

async function insertTableRecord(tableName, data = {}) {
  const queryInterface = db.getQueryInterface();
  const exists = await queryInterface.tableExists(tableName);
  if (!exists) {
    const err = new Error(`Table "${tableName}" does not exist.`);
    err.statusCode = 404;
    throw err;
  }

  const description = await queryInterface.describeTable(tableName);
  const editableColumns = Object.entries(description).filter(
    ([colName]) => !["id", "created_at", "updated_at"].includes(colName.toLowerCase())
  );

  if (editableColumns.length === 0) {
    const err = new Error(`Table "${tableName}" has no editable columns.`);
    err.statusCode = 400;
    throw err;
  }

  const quotedCols = [];
  const placeholders = [];
  const replacements = {};

  editableColumns.forEach(([colName, meta], idx) => {
    const key = `val_${idx}`;
    quotedCols.push(queryInterface.quoteIdentifier(colName));
    placeholders.push(`:${key}`);
    replacements[key] = coerceColumnValue(data[colName], meta);
  });

  const escapedTable = queryInterface.quoteIdentifier(tableName);
  await db.query(
    `INSERT INTO ${escapedTable} (${quotedCols.join(", ")}) VALUES (${placeholders.join(", ")})`,
    {
      replacements,
      type: QueryTypes.INSERT,
    }
  );
}

async function deleteTableRecord(tableName, id) {
  const queryInterface = db.getQueryInterface();
  const exists = await queryInterface.tableExists(tableName);
  if (!exists) {
    const err = new Error(`Table "${tableName}" does not exist.`);
    err.statusCode = 404;
    throw err;
  }

  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    const err = new Error("Invalid record id.");
    err.statusCode = 400;
    throw err;
  }

  const escapedTable = queryInterface.quoteIdentifier(tableName);
  const [result] = await db.query(`DELETE FROM ${escapedTable} WHERE id = :id`, {
    replacements: { id: numericId },
  });

  if (!result || result.affectedRows === 0) {
    const err = new Error(`Record with id ${numericId} not found.`);
    err.statusCode = 404;
    throw err;
  }
}

module.exports = {
  TYPE_MAP,
  VALID_IDENTIFIER,
  createDynamicTable,
  getAllTablesWithSchemas,
  getTableRecords,
  insertTableRecord,
  deleteTableRecord,
};

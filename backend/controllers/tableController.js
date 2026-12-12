const {
  TYPE_MAP,
  VALID_IDENTIFIER,
  createDynamicTable,
  getAllTablesWithSchemas,
  getTableRecords,
  insertTableRecord,
  deleteTableRecord,
} = require("../models/tableModel");

exports.createTable = async (req, res) => {
  try {
    const rawName = typeof req.body.tableName === "string" ? req.body.tableName.trim() : "";
    const rawFields = Array.isArray(req.body.fields) ? req.body.fields : [];

    if (!rawName || !VALID_IDENTIFIER.test(rawName)) {
      return res.status(400).json({
        error: "Invalid table name. Use letters, numbers, and underscores, starting with a letter or underscore.",
      });
    }

    if (rawFields.length === 0) {
      return res.status(400).json({ error: "At least one field is required." });
    }

    const seenNames = new Set();
    const fields = [];

    for (const field of rawFields) {
      const name = typeof field.name === "string" ? field.name.trim() : "";
      const type = typeof field.type === "string" ? field.type.trim().toUpperCase() : "";

      if (!name || !VALID_IDENTIFIER.test(name)) {
        return res.status(400).json({
          error: `Invalid field name "${name}". Use letters, numbers, and underscores, starting with a letter or underscore.`,
        });
      }

      const lowerName = name.toLowerCase();
      if (seenNames.has(lowerName)) {
        return res.status(400).json({ error: `Duplicate field name "${name}".` });
      }
      seenNames.add(lowerName);

      if (!TYPE_MAP[type]) {
        return res.status(400).json({ error: `Unsupported field type "${type}".` });
      }

      fields.push({ name, type });
    }

    await createDynamicTable(rawName, fields);

    return res.status(201).json({
      message: "Table create successfully",
      table: { name: rawName, fields },
    });
  } catch (error) {
    console.error("Error creating table:", error);
    const status = error.statusCode || 500;
    return res.status(status).json({
      error: error.message || "Failed to create table.",
    });
  }
};

exports.listTables = async (req, res) => {
  try {
    const tables = await getAllTablesWithSchemas();
    return res.json({ tables });
  } catch (error) {
    console.error("Error fetching tables:", error);
    return res.status(500).json({ error: "Failed to fetch tables." });
  }
};

exports.getRecords = async (req, res) => {
  try {
    const { tableName } = req.params;
    if (!tableName || !VALID_IDENTIFIER.test(tableName)) {
      return res.status(400).json({ error: "Invalid table name." });
    }

    const records = await getTableRecords(tableName);
    return res.json({ records });
  } catch (error) {
    console.error("Error fetching records:", error);
    const status = error.statusCode || 500;
    return res.status(status).json({
      error: error.message || "Failed to fetch records.",
    });
  }
};

exports.addRecord = async (req, res) => {
  try {
    const { tableName } = req.params;
    if (!tableName || !VALID_IDENTIFIER.test(tableName)) {
      return res.status(400).json({ error: "Invalid table name." });
    }

    const data = req.body && typeof req.body.data === "object" ? req.body.data : req.body;
    await insertTableRecord(tableName, data || {});
    return res.status(201).json({ message: "Record added successfully" });
  } catch (error) {
    console.error("Error adding record:", error);
    const status = error.statusCode || 500;
    return res.status(status).json({
      error: error.message || "Failed to add record.",
    });
  }
};

exports.deleteRecord = async (req, res) => {
  try {
    const { tableName, id } = req.params;
    if (!tableName || !VALID_IDENTIFIER.test(tableName)) {
      return res.status(400).json({ error: "Invalid table name." });
    }

    await deleteTableRecord(tableName, id);
    return res.json({ message: "Record deleted successfully" });
  } catch (error) {
    console.error("Error deleting record:", error);
    const status = error.statusCode || 500;
    return res.status(status).json({
      error: error.message || "Failed to delete record.",
    });
  }
};

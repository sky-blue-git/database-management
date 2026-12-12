const express = require("express");
const tableController = require("../controllers/tableController");

const router = express.Router();

router.get("/tables", tableController.listTables);
router.post("/tables", tableController.createTable);
router.get("/tables/:tableName/records", tableController.getRecords);
router.post("/tables/:tableName/records", tableController.addRecord);
router.delete("/tables/:tableName/records/:id", tableController.deleteRecord);

module.exports = router;

const express = require("express");
const cors = require("cors");
const db = require("./utils/db");
const tableRoutes = require("./routes/tableRoutes");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ message: "Express backend is running" });
});

app.use("/api", tableRoutes);

db.sync().then(() => {
  app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
  });
}).catch((err) => {
  console.log(err);
});

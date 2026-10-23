const express = require("express");
const app = express();
const path = require("path");
const cors = require("cors");
app.use(cors());
const { connectDB } = require("./src/db/dbconnection");
const constant = require("./src/config/const_credential");

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "/src/api/views"));
app.use(express.static(path.join(__dirname, "/public")));

const flash = require("connect-flash");
app.use(flash());
// app.use("/api", require("./src/api/routes/route"));
app.use("/", require("./src/api/routes/route"))
app.use((req, res, next) => {
  if (req.path.startsWith('/.well-known/')) {
    return res.sendStatus(204); // No Content (you can also use 404)
  }
  next();
});
const port = constant.PORT_api;
connectDB();

app.listen(port, () => {
  console.log(`server started on port ${port}`);
});

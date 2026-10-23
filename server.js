const express = require("express");
const app = express();
const path = require("path");
const cors = require("cors");
app.use(cors());
const { connectDB } = require("./src/db/dbconnection");
const constant = require("./src/config/const_credential");

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "/public")));

const flash = require("connect-flash");
app.use(flash());

app.use("/employee", require("./src/employees/routes/route"))
app.use((req, res, next) => {
  if (req.path.startsWith('/.well-known/')) {
    return res.sendStatus(204); 
  }
  next();
});
app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: "Server is running",
    uptime: process.uptime(),
    timestamp: new Date()
  });
});
const port = constant.EMPLOYEE_api;
connectDB();

app.listen(port,'0.0.0.0', () => {
  console.log(`server started on port ${port}`);
});

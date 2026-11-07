const express = require("express");
let session = require("express-session");
const cookieParser = require("cookie-parser");
const path = require("path");
const constant = require("./src/config/const_credential");
const { connectDB } = require("./src/db/dbconnection");
const mongoose = require("mongoose");
const bodyParser = require("body-parser");
const compression = require("compression");
const app = express();
// Gzip pages, CSS and JS (the admin pages and their files are 3-4x smaller this way)
app.use(compression());
// mongoose.set('debug', true);
app.use(cookieParser());
app.use(
  session({
    secret: constant.SECRET_TOKEN,
    resave: true,
    saveUninitialized: true,
    cookie: { maxAge: 6 * 60 * 60 * 1000, httpOnly: true },
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Let the browser keep CSS/JS/images for a day instead of re-checking every
// file on every click. CKEditor never changes, so it is kept longer.
app.use("/ckeditor", express.static(path.join(__dirname, "/public/ckeditor"), { maxAge: "30d" }));
app.use(express.static(path.join(__dirname, "/public"), { maxAge: "1d" }));

const flash = require("connect-flash");
app.use(flash());

app.set("views", path.join(__dirname, "src/admin/views"));
app.set("view engine", "ejs");
const adminRouter = require("./src/admin/routes/adminPanelRoute/route");
app.use("/", adminRouter);

const errorRoute = require("./src/admin/routes/adminPanelRoute/errorRoute");
app.use(errorRoute);
const port = constant.PORT;
connectDB();
app.listen(port, () => {
  console.log(`server started on port ${port}`);
});

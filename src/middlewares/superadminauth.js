// Allows only a logged-in super admin (role "0") through.
const superAdminAuth = (req, res, next) => {
    if (req.session.admin && String(req.session.data?.role) === "0") {
        next();
    } else {
        req.session.error = 'Access denied!';
        res.status(404).redirect("/login-admin");
    }
}

module.exports = superAdminAuth;

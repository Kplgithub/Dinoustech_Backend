const constant = require('../config/const_credential');
const mongoose = require("mongoose");
mongoose.set('strictQuery', true);
// DB = `mongodb+srv://rishikamandaldinoustech_db_user:JfE980JlEu3VJdSL@cluster0.oxatokm.mongodb.net/?appName=Cluster0`
exports.connectDB = async () => {
    try {
        const conn = await mongoose.connect(`${constant.DB_URL}`,{
        // const conn = await mongoose.connect(`mongodb+srv://rishikamandaldinoustech_db_user:JfE980JlEu3VJdSL@cluster0.oxatokm.mongodb.net/dinousTech?appName=Cluster0`,{
        // const conn = await mongoose.connect(`mongodb://localhost:27017/dinousTech`,{
            dbName: constant.DB_NAME || "dinousTech_dev"
        });
        console.log(`Database connected successfully on ${conn.connection.name}`)
    } catch (error) {
        console.log("Database not connected", error);
    }
}
mongoose.set("strictQuery", true)
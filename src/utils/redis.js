let redis = require("redis");
let url = 'redis://127.0.0.1:6379'
let redisClient = redis.createClient(
    {
        url,
        // password: 'MyPass321#'
    }
);
redisClient.connect().catch(console.error)
    .then(async () => {
        await setkeydata('rinku1', { status: true }, 60 * 60);
        console.log('Connected to Redis server successfully');
    });
// redisClient.on('error', err => console.log('Redis Client Error', err));


async function getkeydata(key) {
    let result;
    let data = await redisClient.get(key);
    if (data)
        result = JSON.parse(data);
    else
        result = null;
    return result;
}
async function flushAll() {
    await redisClient.flushAll();
}
async function setkeydata(key, data, timing) {
    let result;
    await redisClient.flushAll();
    redisClient.set(key, JSON.stringify(data), { EX: timing });
    return data;

}
async function deletedata(key) {
    await redisClient.flushAll();
    redisClient.del(key);
}

module.exports = { getkeydata, setkeydata, deletedata, flushAll }
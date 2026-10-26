let redis = require("redis");
let url = 'redis://127.0.0.1:6379'
let redisClient = redis.createClient(
    {
        url,
        // password: 'MyPass321#'
        // Fail fast while Redis is down instead of queueing commands forever
        // (a queued command never answers, so the page hangs until nginx gives 504)
        disableOfflineQueue: true,
    }
);

// Without this listener a Redis restart crashes the whole process
redisClient.on('error', err => console.log('Redis Client Error', err.message));

// Cache may be stale after Redis was away, so clear it every time we (re)connect
redisClient.on('ready', async () => {
    try {
        await setkeydata('rinku1', { status: true }, 60 * 60);
        console.log('Connected to Redis server successfully');
    } catch (error) {
        console.log('Redis ready error', error.message);
    }
});

// If Redis is not up when the app starts, keep trying (the client does not retry a failed first connect)
function connectRedis() {
    redisClient.connect().catch(err => {
        console.log('Redis connect failed, retrying in 5s', err.message);
        setTimeout(connectRedis, 5000);
    });
}
connectRedis();


async function getkeydata(key) {
    let result;
    try {
        let data = await redisClient.get(key);
        if (data)
            result = JSON.parse(data);
        else
            result = null;
    } catch (error) {
        console.log('Redis get error', error.message);
        result = null;
    }
    return result;
}
async function flushAll() {
    try {
        await redisClient.flushAll();
    } catch (error) {
        console.log('Redis flushAll error', error.message);
    }
}
async function setkeydata(key, data, timing) {
    try {
        await redisClient.flushAll();
        await redisClient.set(key, JSON.stringify(data), { EX: timing });
    } catch (error) {
        console.log('Redis set error', error.message);
    }
    return data;

}
async function deletedata(key) {
    try {
        await redisClient.flushAll();
        await redisClient.del(key);
    } catch (error) {
        console.log('Redis delete error', error.message);
    }
}

module.exports = { getkeydata, setkeydata, deletedata, flushAll }

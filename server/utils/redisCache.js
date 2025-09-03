const redisClient = require('../config/redis');

const checkCache = async (cacheKey) => {
  try {
    const cachedData = await redisClient.get(cacheKey);
    
    if (cachedData) {
      console.log('Cache hit for key:', cacheKey);
      return {
        success: true,
        data: JSON.parse(cachedData),
        source: 'cache'
      };
    }
    
    console.log('Cache miss for key:', cacheKey);
    return null;
  } catch (error) {
    console.error('Cache check error:', error);
    return null;
  }
};

const saveToCache = async (cacheKey, data) => {
  try {
    await redisClient.set(cacheKey, JSON.stringify(data), {
      EX: 30 * 24 * 60 * 60 // Cache for 30 days
    });
    return true;
  } catch (error) {
    console.error('Cache save error:', error);
    return false;
  }
};

module.exports = {
  checkCache,
  saveToCache
};
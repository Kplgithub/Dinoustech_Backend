
const moment = require("moment");
const Redis = require('../../utils/redis');

class offerServices {
    constructor() {
        return {
            dashbordData: this.dashbordData.bind(this),
        }
    }
    // --------------------
    async dashbordData(req) {
       
    }
   

}
module.exports = new offerServices();
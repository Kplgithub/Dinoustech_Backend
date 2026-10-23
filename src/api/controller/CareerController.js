const careerModel = require("../../models/careerModel")

class CareerController {
    constructor() {
        return {
            addCareerData: this.addCareerData.bind(this),
        }
    }

    async addCareerData(req, res) {
        try {
           
            if (req.body) {
                
                const { fullname = "",
                    phone = "", email = ""
                    , profile = "", experience = "", expectedctc = "", message = ""
                    , currentctc = "", noticeperiod = "", typename = "" } = req.body
                if (req.file) {
                    req.body.file = `${typename}/${req.file.filename}`
                }

                const careerData = await careerModel.create({
                    fullname, phone,
                    email, profile, experience, expectedctc, message,
                    currentctc, noticeperiod, file: req.body.file
                })
                if (careerData) {
                    res.status(200).json({
                        status: true,
                        message: 'Career data added successfully'
                    })
                }
            }
            else {
                res.status(400).json({
                    status: false,
                    message: 'No data provided'
                })
            }

        } catch (e) {
            console.log(e)
            res.status(500).json({
                status: false,
                message: 'Failed to add career data',
                error: e.message
            })

        }

    }



}


module.exports = new CareerController();
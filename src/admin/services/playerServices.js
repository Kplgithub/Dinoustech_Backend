
const res = require('express/lib/response');
const mongoose = require('mongoose');
const fs = require('fs');
const Redis = require('../../utils/redis');
const careerModel = require("../../models/careerModel")
const constants = require('../../config/const_credential')
class playersServices {
    constructor() {
        return {
            viewAllCareer: this.viewAllCareer.bind(this),
            edit_career: this.edit_career.bind(this),
            edit_career_data: this.edit_career_data.bind(this),
            saveplayerroles: this.saveplayerroles.bind(this),
            addPlayerData: this.addPlayerData.bind(this),
            delete_career: this.delete_career.bind(this),
        }
    }
    // --------------------
    async viewAllCareer(req) {
        try {
            const getTeamName = await careerModel.distinct("profile");
            if (getTeamName) {
                return {
                    status: true,
                    teamName: getTeamName
                }
            } else {
                return {
                    status: false,
                    message: 'Team data not found'
                }
            }
        } catch (error) {
            console.log(error)
            throw error;
        }
    }
    async edit_career(req) {
        try {
            const getPlayerData = await playerModel.findOne({ _id: req.params.playerId });
            if (getPlayerData) {
                return {
                    status: true,
                    playerdata: getPlayerData
                };
            } else {
                return {
                    status: false,
                    message: 'Invalid player found..'
                };
            };
        } catch (error) {
            throw error;
        };
    };
    async edit_career_data(req) {
        try {
            if (req.fileValidationError) {
                return {
                    status: false,
                    message: req.fileValidationError
                }
            };
            let whereIs = {
                is_deleted: false,
                _id: mongoose.Types.ObjectId(req.params.playerId)
            };
            const checkPlayerData = await playerModel.findOne(whereIs);
            if (checkPlayerData) {
                if (req.file) {
                    if (checkPlayerData.image) {
                        var filePath = `public${(checkPlayerData.image)}`;
                        if (fs.existsSync(filePath) == true) {
                            fs.unlinkSync(filePath);
                        };
                    };
                }
                let doc = req.body
                if (req.file) {
                    doc.image = `/${req.body.typename}/${req.file.filename}`
                }
                const updatePlayerData = await playerModel.updateOne(whereIs, {
                    $set: doc
                });
                if (updatePlayerData.modifiedCount == 1) {
                    return {
                        status: true,
                        message: 'player data successfully update'
                    };
                } else {
                    return {
                        status: false,
                        message: 'player data con not update --error--'
                    };
                };
            } else {
                return {
                    status: false,
                    message: 'Invalid player Id ..'
                };
            };
        } catch (error) {
            throw error;
        };
    };
    async saveplayerroles(req) {
        try {
            const checkCradits = await playerModel.findOne({ _id: mongoose.Types.ObjectId(req.body.id) });
            if (checkCradits) {
                const updateCradits = await playerModel.updateOne({ _id: mongoose.Types.ObjectId(req.body.id) }, {
                    $set: {
                        credit: req.body.credit,
                    }
                });
                if (updateCradits.modifiedCount == 1) {
                    return {
                        status: true,
                        message: 'credit successfully update'
                    };
                } else {
                    return {
                        status: false,
                        message: 'credit not updated ..error..'
                    };
                };
            } else {
                return {
                    status: false,
                    message: 'id not found..error..'
                };
            };
        } catch (error) {
            throw error;
        };
    };



    async delete_career(req) {
        try {
            const checkCradits = await careerModel.findById(req.params.careerId);
            if (checkCradits) {
                try {
                    console.log(`public/${checkCradits.file}`)
                    await fs.unlink(`public/${checkCradits.file}`, (err) => {
                        if (err) {
                            console.error('Error deleting file:', err.message);
                            console.log(err);
                            return;
                        }
                        console.log('File deleted successfully.');
                    });
                } catch (fileError) {
                    console.log(fileError)
                    console.error('Error deleting file:', fileError.message);
                    // Optional: You may still proceed to delete the record
                }

                // Delete the database record
                await careerModel.deleteOne({ _id: req.params.careerId });

                return {
                    status: true,
                    message: 'career data successfully deleted'
                }
            } else {
                return {
                    status: false,
                    message: 'id not found..error..'
                };
            };
        } catch (error) {
            throw error;
        };
    };



    async addPlayerData(req) {
        try {
            if (req.fileValidationError) {
                return {
                    status: false,
                    message: req.fileValidationError
                };
            };
            async function getRandomCode() {
                let num = Math.floor(Math.random() * 10000) + 90000;
                let checkKey = await playerModel.find({ players_key: num });
                if (checkKey.length > 0) {
                    getRandomCode();
                };
                return num;
            };
            let generatKey = await getRandomCode();
            let doc = req.body;
            doc.players_key = generatKey;
            if (req.file) {
                doc.image = `/${req.body.typename}/${req.file.filename}`;
            }
            const inertData = new playerModel(doc);
            const saveData = await inertData.save();
            if (saveData) {
                return {
                    status: true,
                    message: 'player data successfully add'
                };
            } else {
                return {
                    status: false,
                    message: 'player data con not add --something wrong--'
                };
            };
        } catch (error) {
            console.log(error);
        };
    };
};
module.exports = new playersServices();
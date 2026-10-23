const teamModel = require('../../models/TechnologyModel');
const mongoose=require("mongoose");
// const teamModel = require('../../models/teamModel');
const Redis = require('../../utils/redis');
class teamsServices{

    constructor(){
        return {
            editTechnology:this.editTechnology.bind(this),
            edit_Technology_Data:this.edit_Technology_Data.bind(this),
            addTechnologyData:this.addTechnologyData.bind(this),
            deleteTechnology:this.deleteTechnology.bind(this),
        }
    }

    async getTechnologyData(data){
        let result = await teamModel.find(data);
        return result;
    }

    async editTechnology(req){
        let whereObj ={
            _id:req.params.id
        }
        let data = await this.getTechnologyData(whereObj);
        if(data.length > 0){
            return data[0];
        }
    }
    async edit_Technology_Data(req){
        if(req.fileValidationError){
            return{
                status:false,
                message:req.fileValidationError
            }

        }
        let whereObj1 = { _id:req.params.id }
        let data1 = await this.getTechnologyData(whereObj1);
        const is_already_team=await teamModel.find({_id:{$ne:mongoose.Types.ObjectId(req.params.id)},technologyName:req.body.technologyName});
        if(is_already_team.length > 0){
            return{
                status:false,
                message:'Technology-Name already Exist..'
            }
        } 
        let whereObj ={
            _id:req.params.id
        }
        let doc=req.body;
        delete doc.typename;
        if(req.file){
            doc.technologyLogo=`/teams/${req.file.filename}`
            let  uploadImg = await this.getTechnologyData(whereObj);
            if(uploadImg[0].logo){
                var fs = require('fs');
                var filePath = `public${uploadImg[0].logo}`;
                // console.log("bgggggg,",fs.existsSync(filePath))
                if(fs.existsSync(filePath) == true){
                    fs.unlinkSync(filePath)
                }
            }
        }
        // console.log(doc)
        const data=await teamModel.updateOne(whereObj,{$set:doc},{
            new: true
        });
        if(data.modifiedCount == 1){
            return {
                status:true,
                message:"Team Update successfully"
            } 
      }
    }
    async addTechnologyData(req){
        try{
            if(req.fileValidationError){
                return{
                    status:false,
                    message:req.fileValidationError
                }
    
            }
            // async function getRandomCode(){
            //     let num = Math.floor(Math.random() * 10000) + 90000;
            //     let checkKey=await teamModel.find({team_key:num});
            //     if(checkKey.length > 0){
            //         getRandomCode();
            //     }
            //     return num ;
            // };
            let doc={};
            doc.technologyName = req.body.technologyName;
            doc.categorys = req.body.category;
            // let generatKey=await getRandomCode();
            // doc.team_key=generatKey;
            // if(req.file){
            //     doc.logo=`/${req.body.typename}/${req.file.filename}`;
            // }
            if (req.file) {
                doc.technologyLogo = `/${req.body.typename}/${req.file.filename}`;
            }
            // doc.teamName=req.body.teamName;
            // doc.short_name=req.body.short_name;
            // doc.color=req.body.color;

            let inertData=new teamModel(doc);
            let saveData=await inertData.save();
            if(saveData){
                return{
                    status:true,
                    message:'add team successfully'
                }
            }else{
                return{
                    status:false,
                    message:'team not add ..something wrong please try letter.'
                }
            }
        }catch(error){
           throw error;
        }
    }
    async deleteTechnology(req) {
        try {
           let data = await teamModel.deleteOne({_id : req.query.Id})
           console.log(data);
           if(data.acknowledged){
            return true;
           }
        } catch (error) {
            throw error;
        }
    }

}
module.exports = new teamsServices()
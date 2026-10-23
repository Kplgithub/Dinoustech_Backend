const mongoose = require('mongoose');
const bcrypt = require("bcryptjs");
const adminModel = require('../../models/adminModel');

class subAdminServices {
  constructor() {
    return {
      addSubAdminData: this.addSubAdminData.bind(this),
      updateSubAdminData: this.updateSubAdminData.bind(this),
    };
  }
 
  async addSubAdminData(req) {
    try {
      const checkMailId = await adminModel.findOne({
        email: req.body.email
      });
      const checkMobile = await adminModel.findOne({
        mobile: req.body.mobile
      });
      if (checkMailId) {
        return {
          status: false,
          message: 'Email Id already Registered',
        };
      }
      else if (checkMobile) {
        return {
          status: false,
          message: 'Mobile Number already Registered',
        };
      } else {
        const salt = bcrypt.genSaltSync(10);
        const hash = bcrypt.hashSync(req.body.password, salt);

        // Permissions
        let permissions = {
          career_manager: req.body.career_manager,
          form_manager: req.body.form_manager,
          category_manager: req.body.category_manager,
          solution_manager: req.body.solution_manager,
          blogs_manager: req.body.blogs_manager,
          portfolio_manager: req.body.portfolio_manager,
          service_manager: req.body.service_manager,
          technology_manager: req.body.technology_manager,
          industries_manager: req.body.industries_manager,
          testimonial_manager: req.body.testimonial_manager,
          page_manager: req.body.page_manager,
          subadmin_manager: req.body.subadminmanager_permissions,
          employee_manager: req.body.employee_manager,
        };

        // Register sub admin
        const insertSubAdmin = new adminModel({
          name: req.body.name,
          email: req.body.email,
          password: hash,
          mobile: req.body.mobile,
          role: '1',
          permissions: permissions,
          countryId:req.session.data.selectcountryId
        });
        let saveSubAdmin = await insertSubAdmin.save();
        // check of saveSubAdmin
        if (saveSubAdmin) {
          return {
            message: 'register successfully',
            status: true,
          };
        }
      }
    } catch (error) {
      console.log("error in addSubAdminData service:", error);
    }
  }

 
  async updateSubAdminData(req) {
    try {
      let permissions = {
          career_manager: req.body.career_permissions,
          form_manager: req.body.form_permissions,
          category_manager: req.body.category_permissions,
          solution_manager: req.body.solution_permissions,
          blogs_manager: req.body.blogs_permissions,
          portfolio_manager: req.body.portfolio_permissions,
          service_manager: req.body.service_permissions,
          technology_manager: req.body.technology_permissions,
          industries_manager: req.body.industries_permissions,
          testimonial_manager: req.body.testimonial_permissions,
          page_manager: req.body.page_permissions,
          subadmin_manager: req.body.subadmin_permissions,
          project_manager: req.body.project_manager,
          employee_manager: req.body.employee_manager,
        };


      let filter = {
        _id: req.params.id
      };

      // update adminmodel
      let updateSubAdmin = await adminModel.findOneAndUpdate(filter, {
        $set: {
          name: req.body.name,
          email: req.body.email,
          mobile: req.body.mobile,
          permissions: permissions,
        }
      }, {
        upsert: true
      })
      // check of updateSubAdmin
      if (updateSubAdmin) {
        return {
          message: 'update successfully',
          status: true,
        };
      }
    } catch (error) {
      console.log("error in updateSubAdminData service:", error);
    }
  }
}

module.exports = new subAdminServices();
const mongoose = require("mongoose");
const moment = require("moment");
const constant = require("../../config/const_credential");
const Redis = require('../../utils/redis');
const formModel = require('../../models/formModel')
const adminModel = require("../../models/adminModel");
const Mail = require("../../utils/mail");
const axios = require("axios");
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.SMTP_GMAIL_USER,
    pass: process.env.SMTP_GMAIL_PASS
  }
});
class receivefundController {
  constructor() {
    return {
      viewallFormRequest: this.viewallFormRequest.bind(this),
      viewAllformDataDatatable: this.viewAllformDataDatatable.bind(this),
      addformData: this.addformData.bind(this),
      getformData: this.getformData.bind(this),
      assignLeadToAdmin:this.assignLeadToAdmin.bind(this),
      getAdminsList:this.getAdminsList.bind(this),
      assignLeadPage:this.assignLeadPage.bind(this),
      assignLeadDatatable:this.assignLeadDatatable.bind(this)
    };
  }


  async addformData(req, res, next) {
    try {
      console.log("req.body", req.body)
      if (req.body) {
        let data = await formModel.create({
          name: req.body.name,
          email: req.body.email || "",
          country: req.body.country || "",
          number: req.body.number || "",
          subject: req.body.subject || "",
          message: req.body.message || "",
          pagefrom: req.body.pagefrom || "",

        })

        const date = moment().format("DD-MM-YYYY HH:mm:ss")
        const mail = new Mail("info@dinoustech.com",);
        await mail.sendHtmlMail(
          mail.email,
          `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>DinousTech Mail</title>
    <style>
        body { font-family: Arial, sans-serif; background-color: #f4f4f4; color: #333; }
        .container { max-width: 600px; margin: 20px auto; background-color: #fff; padding: 20px; border: 1px solid #ddd; }
        .header { text-align: center; font-size: 18px; font-weight: bold; margin-bottom: 20px; }
        .sub-header { text-align: center; color: #888; margin-bottom: 20px; }
        .content { line-height: 1.6; }
        .content p { margin: 8px 0; }
        .content a { color: #007bff; text-decoration: none; }
        .footer { font-size: 12px; text-align: center; color: #777; margin-top: 20px; }
        .social-icons a { margin: 0 5px; text-decoration: none; color: #888; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">Mail From Dinoustech </div>
        <div class="content">
            <p><strong>Offline message sent on:</strong>${date}</p>
            <p><strong>Site:</strong> <a href="dinoustech.com">dinoustech.com</a></p>
            <p><strong>Submitted From:</strong> <a href=" ${data.pagefrom}">${data.pagefrom}</a></p>
            <p><strong>Name:</strong> ${data.name}</p>
            <p><strong>Country Code:</strong> ${data.country}</p>
            <p><strong>Phone:</strong> ${data.number}</p>
            <p><strong>Email:</strong> <a href="mailto:${data.email}">${data.email}</a></p>
            <p><strong>Subject:</strong> ${data.subject}</p>
            <p><strong>Message:</strong> ${data.message}</p>
        </div>
        <div class="footer">
            <br><br>
            Follow us on:
            <div class="social-icons">
                <a href="#">🌐</a>
                <a href="#">🐦</a>
                <a href="#">📘</a>
            </div>
        </div>
    </div>
</body>
</html>
          `,
          `DinousTech Mail`
        );

        return res.redirect("/thanks.html")
      } else {
        return res.redirect("/")
      }


    } catch (error) {
      console.log(error)
      next();
    }
  }


  async getformData(req, res, next) {
    try {
      const recaptchaToken = req.body['g-recaptcha-response'];
      if (!recaptchaToken) {
        return res.status(200).json({
          status: false,
          message: "Please complete the CAPTCHA",
        });
      }

      const secretKey = constant.SECRETKEY; // Google reCAPTCHA secret from .env

      const verificationURL = 'https://www.google.com/recaptcha/api/siteverify';

      const response = await axios.post(verificationURL, null, {
        params: {
          secret: secretKey,
          response: recaptchaToken,
        },
      });

      const data = response.data;

      if (!data.success) {
        return res.status(200).json({
          status: false,
          message: "Captcha verification failed",
        });
      }


      if (req.body) {
        let data = await formModel.create({
          name: req.body.name,
          email: req.body.email || "",
          country: req.body?.country,
          number: req.body.number || "",
          subject: req.body.subject || "",
          message: req.body.message || "",
          pagefrom: req.body.pagefrom || "",

        })

        const date = moment().format("DD-MM-YYYY HH:mm:ss")
        const mail = new Mail("info@dinoustech.com",);
        await mail.sendHtmlMail(
          mail.email,
          `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>DinousTech Mail</title>
    <style>
        body { font-family: Arial, sans-serif; background-color: #f4f4f4; color: #333; }
        .container { max-width: 600px; margin: 20px auto; background-color: #fff; padding: 20px; border: 1px solid #ddd; }
        .header { text-align: center; font-size: 18px; font-weight: bold; margin-bottom: 20px; }
        .sub-header { text-align: center; color: #888; margin-bottom: 20px; }
        .content { line-height: 1.6; }
        .content p { margin: 8px 0; }
        .content a { color: #007bff; text-decoration: none; }
        .footer { font-size: 12px; text-align: center; color: #777; margin-top: 20px; }
        .social-icons a { margin: 0 5px; text-decoration: none; color: #888; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">Mail From Dinoustech </div>
        <div class="content">
            <p><strong>Offline message sent on:</strong>${date}</p>
            <p><strong>Site:</strong> <a href="dinoustech.com">dinoustech.com</a></p>
            <p><strong>Submitted From:</strong> <a href=" ${data.pagefrom}">${data.pagefrom}</a></p>
            <p><strong>Name:</strong> ${data.name}</p>
            <p><strong>Phone:</strong> ${data.number}</p>
            <p><strong>Email:</strong> <a href="mailto:${data.email}">${data.email}</a></p>
            <p><strong>Subject:</strong> ${data.subject}</p>
            <p><strong>Message:</strong> ${data.message}</p>
        </div>
        <div class="footer">
            <br><br>
            Follow us on:
            <div class="social-icons">
                <a href="#">🌐</a>
                <a href="#">🐦</a>
                <a href="#">📘</a>
            </div>
        </div>
    </div>
</body>
</html>
          `,
          `DinousTech Mail`
        );

        return res.status(200).json({
          status: true,
          message: "Form submitted successfully",
        });
      } else {
        return res.status(200).json({
          status: true,
          message: "Something went wrong",
        });
      }


    } catch (error) {
      console.log(error)
      next();
    }
  }
  async viewallFormRequest(req, res, next) {
    try {
      res.locals.message = req.flash();
      const { status, apd_date, req_date, email, mobile } = req.query;
      res.render("receiveFund/viewAllReceiveFund", {
        pending: req.query,
        sessiondata: req.session.data,
        selectQuery: status,
        emailValue: email,
        mobileNo: mobile,
        req_date: req_date,
        apd_date: apd_date,
      });



    } catch (error) {
      // next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
  }
 async viewAllformDataDatatable(req, res, next) {
  try {
    let condition = { movedToCareer: { $ne: true } }

    formModel.countDocuments(condition).exec((err, rows) => {
      let totalFiltered = rows;
      let data = [];
      let count = 1;

      formModel.find(condition).sort({ createdAt: -1 }).exec((err, rows1) => {
        rows1.forEach((index) => {
          data.push({
            S_NO: count,
            name: index.name,
            email: index.email,
            country: index.country,
            number: index.number,
            subject: index.subject,
            pagefrom: index.pagefrom,
            message: index.message || "",
            createdAt: formatDate(new Date(index.createdAt)),
            action: index._id,
            assignedTo: index.assignedTo || 'Not Assigned' 
          });
          
          function formatDate(date) {
            const day = String(date.getDate()).padStart(2, '0');
            const month = String(date.getMonth() + 1).padStart(2, '0');
            const year = date.getFullYear();

            let hours = date.getHours();
            const minutes = String(date.getMinutes()).padStart(2, '0');
            const seconds = String(date.getSeconds()).padStart(2, '0');
            const ampm = hours >= 12 ? 'PM' : 'AM';

            hours = hours % 12;
            hours = hours ? hours : 12;
            const formattedHours = String(hours).padStart(2, '0');

            return `${day}-${month}-${year} ${formattedHours}:${minutes}:${seconds} ${ampm}`;
          }
          count++;
          if (count > rows1.length) {
            let json_data = JSON.stringify({ data });
            res.send(json_data);
          }
        });
      });
    });
  } catch (error) {
    next(error);
  }
}

// New function to assign lead to admin
// async assignLeadToAdmin(req, res, next) {
//   try {
//     const { leadId, adminEmail } = req.body;
    
//     if (!leadId || !adminEmail) {
//       return res.status(400).json({
//         success: false,
//         message: 'Lead ID and Admin Email are required'
//       });
//     }

//     // Update the form document with assigned admin
//     const updatedLead = await formModel.findByIdAndUpdate(
//       leadId,
//       { 
//         assignedTo: adminEmail,
//         assignedAt: new Date(),
//       },
//       { new: true }
//     );

//     if (!updatedLead) {
//       return res.status(404).json({
//         success: false,
//         message: 'Lead not found'
//       });
//     }

//     res.json({
//       success: true,
//       message: 'Lead assigned successfully to ' + adminEmail,
//       data: updatedLead
//     });

//   } catch (error) {
//     console.error('Error assigning lead:', error);
//     res.status(500).json({
//       success: false,
//       message: 'Error assigning lead: ' + error.message
//     });
//   }
// }

async assignLeadToAdmin(req, res, next) {
    try {
      const { leadId, adminEmail } = req.body;

      const updatedLead = await formModel.findByIdAndUpdate(
        leadId,
        { assignedTo: adminEmail, assignedAt: new Date() },
        { new: true }
      );

      if (!updatedLead) {
        return res.status(404).json({ success: false, message: 'Lead not found' });
      }

      // send email
      await transporter.sendMail({
        from: 'dinoustech ',
        to: adminEmail,
        subject: 'New Lead Assigned to You',
        html: `<h3>A new lead has been assigned to you.</h3>`
      });

      return res.json({
        success: true,
        message: 'Lead assigned & email sent',
        data: updatedLead
      });

    } catch (error) {
      console.log(error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

// Function to get all admins (you can modify this based on your admin model)
async getAdminsList(req, res, next) {
  try {
    // This is a sample list - replace with your actual admin fetching logic
    // const admins = [
    //   { email: 'admin1@company.com', name: 'Admin One' },
    //   { email: 'admin2@company.com', name: 'Admin Two' },
    //   { email: 'admin3@company.com', name: 'Admin Three' },
    //   { email: 'manager@company.com', name: 'Manager' },
    //   { email: 'support@company.com', name: 'Support Team' }
    // ];
    
   const admins = await adminModel.find(
  { email: { $ne: req.session.data.email } },
  { email: 1, name: 1 }
);


    res.json({
      success: true,
      data: admins
    });
  } catch (error) {
    console.error('Error fetching admins:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching admins list'
    });
  }
}

async assignLeadPage(req,res){
  try {
      res.locals.message = req.flash();
      const {mobile,email} = req.query;
      res.render("receiveFund/assignLeadPage", {
        sessiondata: req.session.data,
       emailValue: email,
        mobileNo: mobile,
      });

    } catch (error) {
      console.log(error)
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
}

async assignLeadDatatable(req, res, next) {
  try {
    let condition = {
      assignedTo:req.session.data.email
    }

    formModel.countDocuments(condition).exec((err, rows) => {
      let totalFiltered = rows;
      let data = [];
      let count = 1;

      formModel.find(condition).sort({ createdAt: -1 }).exec((err, rows1) => {
        rows1.forEach((index) => {
          data.push({
            S_NO: count,
            name: index.name,
            email: index.email,
            country: index.country,
            number: index.number,
            subject: index.subject,
            pagefrom: index.pagefrom,
            message: index.message || "",
            createdAt: formatDate(new Date(index.createdAt)),
          });
          
          function formatDate(date) {
            const day = String(date.getDate()).padStart(2, '0');
            const month = String(date.getMonth() + 1).padStart(2, '0');
            const year = date.getFullYear();

            let hours = date.getHours();
            const minutes = String(date.getMinutes()).padStart(2, '0');
            const seconds = String(date.getSeconds()).padStart(2, '0');
            const ampm = hours >= 12 ? 'PM' : 'AM';

            hours = hours % 12;
            hours = hours ? hours : 12;
            const formattedHours = String(hours).padStart(2, '0');

            return `${day}-${month}-${year} ${formattedHours}:${minutes}:${seconds} ${ampm}`;
          }
          count++;
          if (count > rows1.length) {
            let json_data = JSON.stringify({ data });
            res.send(json_data);
          }
        });
      });
    });
  } catch (error) {
    next(error);
  }
}


}
module.exports = new receivefundController();
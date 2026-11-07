const BankDetails = require('../../models/BankDetails');
const amountReceivedModel = require('../../models/amountReceivedModel');

exports.createBankDetailsPage = async (req, res) => {
    try {
        res.locals.message = req.flash();
       

        res.render("project/createBankDetailsPage", {
            sessiondata: req.session.data,
            msg: res.locals.message,
           
        });

    } catch (error) {
        console.log(error)
    }
}
// exports.viewBankDetailsPage = async (req, res) => {
//     try {
//         res.locals.message = req.flash();
       

//         res.render("project/viewBankDetails", {
//             sessiondata: req.session.data,
//             msg: res.locals.message,
           
//         });

//     } catch (error) {
//         console.log(error)
//     }
// }

// Add Bank Details
exports.addBankDetails = async (req, res) => {
    try {
        // Create new bank details record
        const bankDetails = new BankDetails({
            account_type: req.body.account_type,
            account_holder_name: req.body.accountHolderName,
            account_number: req.body.accountNumber,
            bank_name: req.body.bankName,
            branch_name: req.body.branchName,
            ifsc_code: String(req.body.ifscCode || '').trim().toUpperCase()
        });
        
        await bankDetails.save();
        
        req.flash('success', 'Bank account added');
        res.redirect('/viewBankDetailsPage');
        
    } catch (error) {
        console.error('Error adding bank details:', error);
        
        if (error.code === 11000) {
            req.flash('error', 'Account number already exists!');
        } else {
            req.flash('error', 'Error adding bank details. Please try again.');
        }
        
        res.redirect('/createBankDetailsPage');
    }
};

// View All Bank Details
// View page
exports.viewBankDetailsPage = async (req, res) => {
  try {
    const message = req.flash();
    const q = String(req.query.search || '').trim();
    const query = {};
    if (q) {
      const rx = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
      query.$or = [{ account_holder_name: rx }, { account_number: rx }, { bank_name: rx }, { branch_name: rx }, { ifsc_code: rx }];
    }
    if (req.query.account_type) query.account_type = req.query.account_type;
    const banks = await BankDetails.find(query).sort({ created_at: 1 }).lean();
    // How much money came into each account (from recorded payments)
    const usage = await amountReceivedModel.aggregate([
      { $match: { bank_id: { $ne: null } } },
      { $group: { _id: '$bank_id', count: { $sum: 1 }, sum: { $sum: '$amount' } } }
    ]);
    const used = {};
    usage.forEach((u) => { used[String(u._id)] = u; });

    res.render('project/viewBankDetails', {
      title: 'Bank Accounts',
      banks,
      used,
      search: q,
      account_type: req.query.account_type || '',
      sessiondata: req.session.data,
      message,
      msg: message
    });
  } catch (error) {
    console.error(error);
    req.flash('error', 'Error loading bank details');
    res.redirect('/showdashboard');
  }
};

exports.toggleBankStatus = async (req, res) => {
  try {
    const bank = await BankDetails.findById(req.params.id);
    if (!bank) {
      req.flash('error', 'Bank account not found');
    } else {
      bank.status = bank.status === 'active' ? 'inactive' : 'active';
      await bank.save();
      req.flash('success', `Account marked ${bank.status}`);
    }
  } catch (e) {
    console.error(e);
    req.flash('error', 'Could not update the account');
  }
  res.redirect('/viewBankDetailsPage');
};


// DataTable AJAX endpoint
exports.viewAllBankDetailsDT = async (req, res) => {
  try {
    const draw = parseInt(req.body.draw) || 1;
    const start = parseInt(req.body.start) || 0;
    const length = parseInt(req.body.length) || 10;

    const orderColumnIndex = req.body.order?.[0]?.column ?? 9;
    const orderDirection = req.body.order?.[0]?.dir === 'asc' ? 1 : -1;

    const searchValue = req.body.search?.value || '';

    const {
      account_holder_name,
      account_number,
      bank_name,
      account_type,
      status,
      ifsc_code,
      branch_name,
      start_date,
      end_date
    } = req.body;

    /* ================= BUILD QUERY ================= */

    let query = {};

    if (account_holder_name?.trim()) {
      query.account_holder_name = { $regex: account_holder_name, $options: 'i' };
    }

    if (account_type?.trim()) {
  query.account_type = account_type;
}


    if (account_number?.trim()) {
      query.account_number = { $regex: account_number, $options: 'i' };
    }

    if (bank_name?.trim()) {
      query.bank_name = { $regex: bank_name, $options: 'i' };
    }

    if (account_type?.trim()) {
      query.account_type = account_type;
    }

    if (status?.trim()) {
      query.status = status;
    }

    if (ifsc_code?.trim()) {
      query.ifsc_code = { $regex: ifsc_code, $options: 'i' };
    }

    if (branch_name?.trim()) {
      query.branch_name = { $regex: branch_name, $options: 'i' };
    }

    // Date filter – SAFE version
    if (
      (start_date && start_date.trim() !== '') ||
      (end_date && end_date.trim() !== '')
    ) {
      query.created_at = {};

      if (start_date) {
        const startDate = new Date(start_date);
        startDate.setHours(0, 0, 0, 0);
        query.created_at.$gte = startDate;
      }

      if (end_date) {
        const endDate = new Date(end_date);
        endDate.setHours(23, 59, 59, 999);
        query.created_at.$lte = endDate;
      }
    }

    // Global search (DataTables default)
    if (searchValue) {
      query.$or = [
        { account_holder_name: { $regex: searchValue, $options: 'i' } },
        { account_number: { $regex: searchValue, $options: 'i' } },
        { bank_name: { $regex: searchValue, $options: 'i' } },
        { branch_name: { $regex: searchValue, $options: 'i' } },
        { ifsc_code: { $regex: searchValue, $options: 'i' } }
      ];
    }

    /* ================= SORTING ================= */

    const columnMap = [
      null, // control
      null, // S.No
      'account_holder_name',
      'account_number',
      'bank_name',
      'branch_name',
      'account_type',
      'ifsc_code',
      'status',
      'created_at'
    ];

    const sortColumn = columnMap[orderColumnIndex] || 'created_at';

    /* ================= QUERY DB ================= */

    const totalRecords = await BankDetails.countDocuments({});
    const filteredRecords = await BankDetails.countDocuments(query);

    const data = await BankDetails.find(query)
      .sort({ [sortColumn]: orderDirection })
      .skip(start)
      .limit(length)
      .lean();

    /* ================= FORMAT RESPONSE ================= */

    const formattedData = data.map((item, index) => ({
      _id: item._id,
      count: start + index + 1,
      account_holder_name: item.account_holder_name,
      account_number: item.account_number,
      bank_name: item.bank_name,
      branch_name: item.branch_name || '',
      account_type: item.account_type,
      ifsc_code: item.ifsc_code,
      status: item.status,
      created_at: new Date(item.created_at).toLocaleDateString('en-IN'),
      updated_at: item.updated_at
        ? new Date(item.updated_at).toLocaleDateString('en-IN')
        : 'N/A'
    }));

    res.json({
      draw,
      recordsTotal: totalRecords,
      recordsFiltered: filteredRecords,
      data: formattedData
    });
  } catch (error) {
    console.error('DataTable Error:', error);
    res.status(500).json({
      draw: req.body.draw || 1,
      recordsTotal: 0,
      recordsFiltered: 0,
      data: []
    });
  }
};


// Get Add Bank Details Form
exports.getAddBankDetails = (req, res) => {
    res.render('admin/addBankDetails', {
        title: 'Add Bank Details'
    });
};

exports.editBankDetailsPage = async (req, res) => {
  try {

    res.locals.message = req.flash();
    const bank = await BankDetails.findById(req.params.id).lean();
    if (!bank) {
      req.flash('error', 'Bank details not found');
      return res.redirect('/viewBankDetailsPage');
    }

    res.render('project/editBankDetails', {
      title: 'Edit Bank Details',
      bank,
      sessiondata: req.session.data,
      msg: res.locals.message
    });
  } catch (err) {
    console.error(err);
    req.flash('error', 'Something went wrong');
    res.redirect('/viewBankDetailsPage');
  }
};


// Update Bank Details
exports.updateBankDetails = async (req, res) => {
  try {
    const {
      account_type,
      account_holder_name,
      account_number,
      bank_name,
      branch_name,
      ifsc_code
    } = req.body;

    await BankDetails.findByIdAndUpdate(
      req.params.id,
      {
        account_type,
        account_holder_name,
        account_number,
        bank_name,
        branch_name,
        ifsc_code,
        updated_at: new Date()
      }
    );

    req.flash('success', 'Bank details updated successfully');
    res.redirect('/viewBankDetailsPage');
  } catch (err) {
    console.error(err);
    req.flash('error', 'Failed to update bank details');
    res.redirect('/viewBankDetailsPage');
  }
};

// Delete Bank Details
exports.deleteBankDetails = async (req, res) => {
    try {
        const id = req.params.id;
        await BankDetails.findByIdAndDelete(id);
        
        req.flash('success', 'Bank details deleted successfully!');
        res.redirect('/viewBankDetailsPage');
        
    } catch (error) {
        console.error('Error deleting bank details:', error);
        req.flash('error', 'Error deleting bank details');
        res.redirect('/viewBankDetailsPage');
    }
};


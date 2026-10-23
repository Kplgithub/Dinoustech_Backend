const departmentModel = require('../../models/department-model');


exports.deparmentInsertData = async (req) => {
    try {

        const { name, description, status } = req.body;
        const findIfAlreadyExist = await departmentModel.findOne({ name: name })
        console.log(findIfAlreadyExist,"findIfAlreadyExist")
        if (findIfAlreadyExist) {
            return {
                success: false,
                message: "Department Already Present"
            }

        };
        await departmentModel.create({
            name,
            description,
            status,
            deletedAt: new Date()
        });

        return {
            success: true,
            message: "Department added sucessfully"
        }

    } catch (error) {
        console.log(error);
        return {
            success: false,
            message: "Something went wrong"
        }
    }
}

// UPDATE department
exports.departmentUpdate = async (req, res, next) => {
  try {
    const { name, description, status } = req.body;

    await departmentModel.findByIdAndUpdate(
      req.params.id,
      {
        name: name.trim(),
        description,
        status
      },
      { new: true }
    );

  
    return {
            success: true,
            message: "Department updated successfully"
        }
  } catch (error) {
    console.error(error);

   return {
            success: false,
            message: "Something went wrong"
        }
  }
};

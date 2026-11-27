
import mongoose from "mongoose";
import Project from "../models/Project.js";
import User from "../models/User.js"
// Helper: Validate date format and actual calendar date

const isValidDate = (value) => {
  if (value === "" || value === undefined || value === null) {
    return true;
  }

  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
};

// Helper: Validate HTTP/HTTPS URLs
const isValidUrl = (value) => {
  if (value === "" || value === undefined || value === null) {
    return true;
  }

  if (typeof value !== "string") return false;

  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol);
  } catch {
    return false;
  }
};

// Helper: Validate project input
const validateProjectData = (data, { isUpdate = false } = {}) => {
  if (!isUpdate || data.title !== undefined) {
    if (
      typeof data.title !== "string" ||
      data.title.trim().length < 2 ||
      data.title.trim().length > 100
    ) {
      return "Title must be between 2 and 100 characters";
    }
  }

  if (data.description !== undefined) {
    if (
      typeof data.description !== "string" ||
      data.description.length > 2000
    ) {
      return "Description must not exceed 2000 characters";
    }
  }

  if (data.techStack !== undefined) {
    if (!Array.isArray(data.techStack)) {
      return "Tech stack must be an array";
    }

    if (
      data.techStack.length > 20 ||
      !data.techStack.every(
        (item) =>
          typeof item === "string" &&
          item.trim().length > 0 &&
          item.trim().length <= 40
      )
    ) {
      return "Tech stack allows maximum 20 items, each up to 40 characters";
    }
  }

  for (const field of ["githubLink", "liveLink"]) {
    if (data[field] !== undefined && !isValidUrl(data[field])) {
      return `${field} must be a valid HTTP/HTTPS URL`;
    }
  }

  for (const field of ["startDate", "endDate"]) {
    if (data[field] !== undefined && !isValidDate(data[field])) {
      return `${field} must be a valid YYYY-MM-DD date`;
    }
  }

  if (
    data.category !== undefined &&
    !["web", "mobile", "design", "backend", "fullstack", "other"].includes(
      data.category
    )
  ) {
    return "Invalid project category";
  }

  if (
    data.status !== undefined &&
    !["draft", "published", "featured"].includes(data.status)
  ) {
    return "Invalid project status";
  }

  if (
    data.imageUrl !== undefined &&
    (typeof data.imageUrl !== "string" || data.imageUrl.length > 1000)
  ) {
    return "Invalid image URL";
  }

  return null;
};


// GET ALL PROJECTS - DASHBOARD
export const getProjects = async (req, res) => {
  try {
    const projects = await Project.find({
      userId: req.user._id,
    })
      .sort({ createdAt: -1, _id: -1 })
      .lean();

    return res.json(projects);
  } catch (error) {
    console.error("Get projects error:", error);

    return res.status(500).json({
      message: "Server error",
    });
  }
};



// GET PUBLIC PROJECTS
// Only published and featured projects
export const getPublicProjects = async (req, res) => {
  try {
    const { username } = req.params;

    // Find portfolio owner by username
    const user = await User.findOne({
      username: username.toLowerCase(),
    })
      .select("_id")
      .lean();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Portfolio not found",
      });
    }

    // Fetch only public projects
    const projects = await Project.find({
      userId: user._id,
      status: { $in: ["published", "featured"] },
    })
      .select(
        "title description techStack githubLink liveLink imageUrl category status startDate endDate createdAt"
      )
      .sort({ createdAt: -1, _id: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      projects,
    });

  } catch (error) {
    console.error("Get public projects error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};



// CREATE PROJECT
export const createProject = async (req, res) => {
  try {
    const {
      title,
      description,
      techStack,
      githubLink,
      liveLink,
      imageUrl,
      startDate,
      endDate,
      status,
      category,
    } = req.body;

    const validationError = validateProjectData({
      title,
      description,
      techStack,
      githubLink,
      liveLink,
      imageUrl,
      startDate,
      endDate,
      status,
      category,
    });

    if (validationError) {
      return res.status(400).json({
        message: validationError,
      });
    }

    // Date range validation
    if (startDate && endDate && endDate < startDate) {
      return res.status(400).json({
        message: "End date cannot be before start date",
      });
    }

    // Only admins should be allowed to create featured projects
    if (status === "featured" && req.user.role !== "admin") {
      return res.status(403).json({
        message: "Only admins can feature projects",
      });
    }

    const project = await Project.create({
      userId: req.user._id,
      title: title.trim(),
      description,
      techStack: techStack || [],
      githubLink,
      liveLink,
      imageUrl,
      startDate,
      endDate,
      status,
      category,
    });

    return res.status(201).json({
      message: "Project created successfully",
      project,
    });
  } catch (error) {
    console.error("Create project error:", error);

    if (
      error.name === "ValidationError" ||
      error.name === "CastError"
    ) {
      return res.status(400).json({
        message: error.message,
      });
    }

    return res.status(500).json({
      message: "Server error",
    });
  }
};


// UPDATE PROJECT
export const updateProject = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid project ID",
      });
    }

    const allowedFields = [
      "title",
      "description",
      "techStack",
      "githubLink",
      "liveLink",
      "imageUrl",
      "startDate",
      "endDate",
      "status",
      "category",
    ];

    const updateData = {};

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
      }
    });

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        message: "No valid fields provided for update",
      });
    }

    const validationError = validateProjectData(updateData, {
      isUpdate: true,
    });

    if (validationError) {
      return res.status(400).json({
        message: validationError,
      });
    }

    // Find only the logged-in user's project
    const existingProject = await Project.findOne({
      _id: req.params.id,
      userId: req.user._id,
    }).select("startDate endDate");

    if (!existingProject) {
      return res.status(404).json({
        message: "Project not found",
      });
    }

    const nextStartDate =
      updateData.startDate ?? existingProject.startDate;

    const nextEndDate =
      updateData.endDate ?? existingProject.endDate;

    if (
      nextStartDate &&
      nextEndDate &&
      nextEndDate < nextStartDate
    ) {
      return res.status(400).json({
        message: "End date cannot be before start date",
      });
    }

    if (
      updateData.status === "featured" &&
      req.user.role !== "admin"
    ) {
      return res.status(403).json({
        message: "Only admins can feature projects",
      });
    }

    if (updateData.title !== undefined) {
      updateData.title = updateData.title.trim();
    }

    if (updateData.techStack !== undefined) {
      updateData.techStack = updateData.techStack.map((item) =>
        item.trim()
      );
    }

    const project = await Project.findOneAndUpdate(
      {
        _id: req.params.id,
        userId: req.user._id,
      },
      {
        $set: updateData,
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!project) {
      return res.status(404).json({
        message: "Project not found",
      });
    }

    return res.json({
      message: "Project updated successfully",
      project,
    });
  } catch (error) {
    console.error("Update project error:", error);

    if (
      error.name === "ValidationError" ||
      error.name === "CastError"
    ) {
      return res.status(400).json({
        message: error.message,
      });
    }

    return res.status(500).json({
      message: "Server error",
    });
  }
};


// DELETE PROJECT
export const deleteProject = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid project ID",
      });
    }

    const project = await Project.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!project) {
      return res.status(404).json({
        message: "Project not found",
      });
    }

    return res.json({
      message: "Project deleted successfully",
    });
  } catch (error) {
    console.error("Delete project error:", error);

    return res.status(500).json({
      message: "Server error",
    });
  }
};

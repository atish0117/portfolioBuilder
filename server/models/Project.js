
import mongoose from "mongoose";

const isValidDate = (value) => {
  if (!value) return true;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
};

const isValidUrl = (value) => {
  if (!value) return true;

  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol);
  } catch {
    return false;
  }
};

const projectSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    title: {
      type: String,
      required: [true, "Project title is required"],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
    },

    techStack: {
      type: [
        {
          type: String,
          trim: true,
          maxlength: 40,
        },
      ],
      default: [],
      validate: {
        validator: (arr) =>
          Array.isArray(arr) &&
          arr.length <= 20 &&
          arr.every((item) => item.length > 0),
        message: "Maximum 20 valid technologies are allowed",
      },
    },

    githubLink: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
      validate: {
        validator: isValidUrl,
        message: "GitHub link must be a valid HTTP/HTTPS URL",
      },
    },

    liveLink: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
      validate: {
        validator: isValidUrl,
        message: "Live link must be a valid HTTP/HTTPS URL",
      },
    },

    imageUrl: {
      type: String,
      trim: true,
      default: "",
    },

    category: {
      type: String,
      enum: ["web", "mobile", "design", "backend", "fullstack", "other"],
      default: "other",
    },

    status: {
      type: String,
      enum: ["draft", "published", "featured"],
      default: "published",
    },

    startDate: {
      type: String,
      default: "",
      validate: {
        validator: isValidDate,
        message: "Start date must be a valid YYYY-MM-DD date",
      },
    },

    endDate: {
      type: String,
      default: "",
      validate: {
        validator: isValidDate,
        message: "End date must be a valid YYYY-MM-DD date",
      },
    },
  },
  {
    timestamps: true,
  }
);

// Ensure end date is not before start date
projectSchema.pre("validate", function () {
  if (
    this.startDate &&
    this.endDate &&
    this.endDate < this.startDate
  ) {
    this.invalidate("endDate", "End date cannot be before start date");
  }
});

// User-specific project listing index
projectSchema.index({ userId: 1, createdAt: -1 });

// Public project filtering + sorting index
projectSchema.index({ userId: 1, status: 1, createdAt: -1 });

const Project = mongoose.model("Project", projectSchema);

export default Project;

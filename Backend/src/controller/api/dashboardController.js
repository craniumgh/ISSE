import db from "../../config/db.js";
import dayjs from "dayjs";

/**
 * User Dashboard Statistics
 */
export const getUserDashboardController = async (req, res) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(400).json({ message: "User identity required" });
    }

    const [client] = await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [userId]);
    const transactions = await db.query(
      `SELECT * FROM tbl_transactions 
       WHERE userId = ? 
         AND (type = 'credit' OR bookingStatus IS NOT NULL) 
         AND freelancerId IS NOT NULL 
         AND freelancerId != '' 
         AND (withdrawMethod IS NULL OR withdrawMethod = '')`,
      [userId]
    );

    const totalSpent = transactions
      .filter((t) => ["success", "completed", "paid"].includes(t.status?.toLowerCase()))
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);

    const totalActive = transactions.filter((t) => t.status === "pending").length;
    const totalCompleted = transactions.filter((t) => ["success", "completed", "paid"].includes(t.status?.toLowerCase())).length;
    const totalOngoing = 0;

    return res.status(200).json({
      totalActive,
      totalCompleted,
      totalOngoing,
      totalSpent: totalSpent || Number(client?.wallet || 0),
    });
  } catch (error) {
    console.error("Error in getUserDashboardController:", error);
    return res.status(500).json({ message: error.message });
  }
};

/**
 * Yaar Dashboard Statistics
 */
export const getFreelancerDashboardController = async (req, res) => {
  try {
    const freelancerId = req.userId || req.freelancer?._id;
    if (!freelancerId) {
      return res.status(400).json({ message: "Yaar identity required" });
    }

    const [yaar] = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [freelancerId]);
    if (!yaar) {
      return res.status(404).json({ message: "Yaar not found" });
    }

    const startOfMonth = dayjs().startOf("month").toDate();
    const endOfMonth = dayjs().endOf("month").toDate();
    const startOfToday = dayjs().startOf("day").toDate();
    const endOfToday = dayjs().endOf("day").toDate();

    // Fetch all transactions/bookings for this Yaar with Client details
    const txRows = await db.query(
      `SELECT 
        t._id, t._id as bookingId, t.amount, t.status, t.bookingStatus, t.created_at, t.description,
        t.freelancerAmount, t.commission,
        c._id AS client_id, c.firstName, c.lastName, c.profile, c.phoneNumber, c.city, c.state
      FROM tbl_transactions t
      LEFT JOIN tbl_clients c ON t.userId = c._id
      WHERE t.freelancerId = ? AND t.type = 'credit'
      ORDER BY t.created_at DESC`,
      [freelancerId]
    );

    const parseMeta = (desc, createdAt) => {
      let activity = "Explore";
      let date = createdAt;
      let time = "6:00 PM";
      let address = yaar?.city ? `${yaar.city}, Public Meeting Place` : "Indore, Madhya Pradesh";
      let duration = 1;
      let notes = "";

      if (desc && typeof desc === "string") {
        const trimmed = desc.trim();
        if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
          try {
            const parsed = JSON.parse(trimmed);
            if (parsed.activity && parsed.activity !== "Companionship" && parsed.activity !== "Activity") {
              activity = parsed.activity;
            }
            if (parsed.date) date = parsed.date;
            if (parsed.time) time = parsed.time;
            if (parsed.address) address = parsed.address;
            if (parsed.duration) duration = Number(parsed.duration) || 1;
            if (parsed.notes) notes = parsed.notes;
          } catch (_) {}
        } else if (trimmed.length > 0 && trimmed !== "Booked via InstaYaar Mobile App") {
          notes = trimmed;
        }
      }
      return { activity, date, time, address, duration, notes };
    };

    const formattedList = txRows.map((r) => {
      const meta = parseMeta(r.description, r.created_at);
      const clientFullName = [r.firstName, r.lastName].filter(Boolean).join(" ").trim() || r.phoneNumber || "Client";
      const bStatus = (r.bookingStatus || r.status || "pending").toLowerCase();

      const dateTimeAreaParts = [
        meta.date ? dayjs(meta.date).format("D MMM, YYYY") : "Today",
        meta.time || "6:00 PM",
        `${meta.duration || 1} hrs`,
        meta.address || "Public Place",
      ].filter(Boolean);

      return {
        _id: r._id,
        id: r._id,
        bookingId: r._id,
        bookingCode: `BK-${r._id.slice(0, 8).toUpperCase()}`,
        amount: Number(r.amount || 0),
        price: Number(r.freelancerAmount || r.amount || 0),
        status: bStatus,
        bookingStatus: bStatus,
        activity: meta.activity,
        activityTitle: meta.activity,
        serviceTitle: meta.activity,
        scheduledDate: meta.date || r.created_at,
        bookingDate: meta.date || r.created_at,
        timeSlot: meta.time || "6:00 PM",
        bookingTime: meta.time || "6:00 PM",
        location: meta.address,
        address: meta.address,
        dateTimeArea: dateTimeAreaParts.join(" • "),
        durationHours: meta.duration,
        notes: meta.notes,
        clientName: clientFullName,
        clientAvatarUrl: r.profile || "",
        created_at: r.created_at,
        client: {
          _id: r.client_id,
          id: r.client_id,
          firstName: r.firstName || "Client",
          lastName: r.lastName || "",
          profile: r.profile || "",
          profileImage: r.profile || "",
          phoneNumber: r.phoneNumber || "",
        },
        userId: {
          _id: r.client_id,
          id: r.client_id,
          firstName: r.firstName || "Client",
          lastName: r.lastName || "",
          profile: r.profile || "",
          profileImage: r.profile || "",
          phoneNumber: r.phoneNumber || "",
        },
      };
    });

    const pendingRequests = formattedList.filter((b) =>
      b.status === "pending" || b.status === "requested" || b.status === "applied"
    );

    const todayBookings = formattedList.filter((b) => {
      const created = new Date(b.created_at);
      const isToday = created >= startOfToday && created <= endOfToday;
      return isToday && (b.status === "confirmed" || b.status === "in_progress" || b.status === "pending");
    });

    const completedBookings = formattedList.filter((b) =>
      b.status === "completed" || b.status === "success"
    );

    const thisMonthCompleted = completedBookings.filter((b) => {
      const created = new Date(b.created_at);
      return created >= startOfMonth && created <= endOfMonth;
    });

    const thisMonthEarnings = thisMonthCompleted.reduce((sum, b) => sum + Number(b.price || b.amount || 0), 0);
    const totalEarned = Number(yaar.totalEarning || 0) || completedBookings.reduce((sum, b) => sum + Number(b.price || b.amount || 0), 0);

    const payload = {
      todayBookingsCount: todayBookings.length,
      todayBookings: todayBookings.length,
      pendingRequestsCount: pendingRequests.length,
      pendingRequests: pendingRequests,
      thisMonthEarnings,
      earningsThisMonth: thisMonthEarnings,
      totalEarned,
      totalCompleted: completedBookings.length,
      recentBookings: formattedList.slice(0, 10),
      upcomingBookings: formattedList.filter((b) => b.status === "confirmed"),
      availability: {
        isAvailableNow: Boolean(yaar.isAvailableNow),
        instantBooking: Boolean(yaar.instantBooking),
        isOnline: Boolean(yaar.isOnline),
      },
    };

    return res.status(200).json({
      success: true,
      result: payload,
      data: payload,
      ...payload,
    });
  } catch (error) {
    console.error("Error in getFreelancerDashboardController:", error);
    return res.status(500).json({ message: error.message });
  }
};

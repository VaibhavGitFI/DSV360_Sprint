"use strict";

/**
 * Fire-and-forget email notification when a task/story/subtask is assigned.
 * Failures are logged but never propagated to the caller.
 *
 * Accepted fields:
 *   assigneeId, itemType, title, status, dueDate,
 *   assignerName, projectName, sprintName, priority, description, estimatedHours
 */
function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function sendAssignmentEmail(catalystApp, {
  assigneeId, itemType, title, status, dueDate,
  assignerName, projectName, sprintName, priority, description, estimatedHours,
}) {
  if (!assigneeId) return;

  try {
    const userDetails = await catalystApp.userManagement().getUserDetails(assigneeId);
    const email = userDetails?.email_id;
    if (!email) {
      console.warn("[NotificationService] No email found for assignee:", assigneeId);
      return;
    }

    const firstName = escapeHtml(userDetails.first_name || "");
    const lastName = escapeHtml(userDetails.last_name || "");
    const typeLabel = escapeHtml((itemType || "Item").replace(/_/g, " "));
    const statusDisplay = escapeHtml((status || "NOT_STARTED").replace(/_/g, " "));
    const priorityDisplay = escapeHtml((priority || "").replace(/_/g, " "));
    const assignedBy = escapeHtml(assignerName || "Your project manager");
    const safeTitle = escapeHtml(title || "Untitled");
    const safeDescription = escapeHtml(description || "");
    const safeProjectName = escapeHtml(projectName || "");
    const safeSprintName = escapeHtml(sprintName || "");
    const safeDueDate = escapeHtml(dueDate || "");
    const dateNow = new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

    // Build optional detail rows
    const optionalRows = [];

    if (projectName) {
      optionalRows.push(`<tr>
        <td style="padding: 10px 14px; font-weight: bold; color: #555; border-bottom: 1px solid #eee;">Project</td>
        <td style="padding: 10px 14px; color: #333; border-bottom: 1px solid #eee;">${safeProjectName}</td>
      </tr>`);
    }

    if (sprintName) {
      optionalRows.push(`<tr style="background-color: #f9fafb;">
        <td style="padding: 10px 14px; font-weight: bold; color: #555; border-bottom: 1px solid #eee;">Sprint</td>
        <td style="padding: 10px 14px; color: #333; border-bottom: 1px solid #eee;">${safeSprintName}</td>
      </tr>`);
    }

    if (priorityDisplay) {
      const prColor = { CRITICAL: "#dc2626", HIGH: "#ea580c", MEDIUM: "#2563eb", LOW: "#16a34a" }[priority?.toUpperCase()] || "#2563eb";
      optionalRows.push(`<tr>
        <td style="padding: 10px 14px; font-weight: bold; color: #555; border-bottom: 1px solid #eee;">Priority</td>
        <td style="padding: 10px 14px; border-bottom: 1px solid #eee;">
          <span style="display: inline-block; padding: 4px 12px; background-color: ${prColor}; color: #ffffff; border-radius: 4px; font-size: 12px; font-weight: bold;">${priorityDisplay}</span>
        </td>
      </tr>`);
    }

    if (dueDate) {
      optionalRows.push(`<tr style="background-color: #f9fafb;">
        <td style="padding: 10px 14px; font-weight: bold; color: #555; border-bottom: 1px solid #eee;">Due Date</td>
        <td style="padding: 10px 14px; color: #333; border-bottom: 1px solid #eee;">${safeDueDate}</td>
      </tr>`);
    }

    if (estimatedHours && Number(estimatedHours) > 0) {
      const h = Math.floor(Number(estimatedHours));
      const m = Math.round((Number(estimatedHours) - h) * 60);
      const timeStr = m > 0 ? `${h}h ${m}m` : `${h}h`;
      optionalRows.push(`<tr>
        <td style="padding: 10px 14px; font-weight: bold; color: #555; border-bottom: 1px solid #eee;">Estimated Time</td>
        <td style="padding: 10px 14px; color: #333; border-bottom: 1px solid #eee;">${timeStr}</td>
      </tr>`);
    }

    const descriptionBlock = safeDescription
      ? `<div style="margin: 16px 0 24px; padding: 14px 18px; background-color: #f9fafb; border-left: 4px solid #007BFF; border-radius: 4px;">
           <div style="font-size: 11px; font-weight: bold; color: #999; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 6px;">Description</div>
           <p style="margin: 0; color: #333; font-size: 14px; line-height: 1.6;">${safeDescription}</p>
         </div>`
      : "";

    const html = `<html>
<body style="font-family: 'Segoe UI', 'Arial', sans-serif; background-color: #f0f2f5; margin: 0; padding: 0; color: #555;">
  <div style="max-width: 600px; margin: 40px auto; background: #ffffff; border-radius: 12px; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08); overflow: hidden;">

    <!-- Header Banner -->
    <div style="background: linear-gradient(135deg, #007BFF 0%, #0056CC 100%); padding: 28px 30px; text-align: left;">
      <img alt="DSV360" width="80" height="62"
           src="https://fristinetech.com/wp-content/uploads/2023/11/Google-Ads-Logo.png"
           style="max-width: 100px; margin-bottom: 12px;">
      <h1 style="color: #ffffff; font-size: 22px; margin: 0; font-weight: 700;">
        New ${typeLabel} Assigned
      </h1>
      <p style="color: rgba(255,255,255,0.85); font-size: 13px; margin: 6px 0 0;">
        ${dateNow}
      </p>
    </div>

    <!-- Body -->
    <div style="padding: 28px 30px;">

      <!-- Greeting -->
      <p style="color: #333; font-size: 16px; line-height: 1.5; margin: 0 0 8px;">
        Hello <strong>${firstName} ${lastName}</strong>,
      </p>
      <p style="color: #555; font-size: 15px; line-height: 1.5; margin: 0 0 20px;">
        <strong>${assignedBy}</strong> has assigned you a new <strong style="color: #007BFF;">${typeLabel.toLowerCase()}</strong> on DSV360:
      </p>

      <!-- Title Card -->
      <div style="padding: 16px 18px; background-color: #f0f4ff; border-radius: 8px; border: 1px solid #e0e7ff; margin-bottom: 16px;">
        <div style="font-size: 11px; font-weight: bold; color: #6b7280; text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 6px;">${typeLabel} Title</div>
        <div style="font-size: 18px; font-weight: 700; color: #1e293b;">${safeTitle}</div>
      </div>

      ${descriptionBlock}

      <!-- Details Table -->
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 14px; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
        <tr style="background-color: #f9fafb;">
          <td style="padding: 10px 14px; font-weight: bold; color: #555; border-bottom: 1px solid #eee;">Type</td>
          <td style="padding: 10px 14px; color: #333; border-bottom: 1px solid #eee;">${typeLabel}</td>
        </tr>
        <tr>
          <td style="padding: 10px 14px; font-weight: bold; color: #555; border-bottom: 1px solid #eee;">Status</td>
          <td style="padding: 10px 14px; border-bottom: 1px solid #eee;">
            <span style="display: inline-block; padding: 4px 12px; background-color: #007BFF; color: #ffffff; border-radius: 4px; font-size: 12px; font-weight: bold;">${statusDisplay}</span>
          </td>
        </tr>
        <tr style="background-color: #f9fafb;">
          <td style="padding: 10px 14px; font-weight: bold; color: #555; border-bottom: 1px solid #eee;">Assigned By</td>
          <td style="padding: 10px 14px; color: #333; font-weight: bold; border-bottom: 1px solid #eee;">${assignedBy}</td>
        </tr>
        ${optionalRows.join("\n        ")}
      </table>

      <!-- CTA Button -->
      <div style="text-align: center; margin: 28px 0 16px;">
        <a href="${process.env.CATALYST_USER_ENVIRONMENT === "Production" ? "https://project.dsv360.ai" : "https://project-management-60040289923.development.catalystserverless.in"}/#/sprints"
           style="display: inline-block; padding: 14px 36px; background: linear-gradient(135deg, #007BFF 0%, #0056CC 100%); color: #ffffff; text-decoration: none; border-radius: 8px; font-size: 15px; font-weight: bold; letter-spacing: 0.02em;">
          View on DSV360
        </a>
      </div>

      <!-- Note -->
      <p style="color: #9ca3af; font-size: 13px; margin-top: 20px; line-height: 1.5;">
        If you believe this was sent by mistake, please contact your project manager or reply to this email.
      </p>
    </div>

    <!-- Footer -->
    <div style="padding: 18px 30px; background-color: #f9fafb; border-top: 1px solid #e5e7eb;">
      <p style="color: #9ca3af; font-size: 12px; margin: 0;">
        &copy; ${new Date().getFullYear()} DSV360 by Fristine Infotech. All rights reserved.
      </p>
    </div>
  </div>
</body>
</html>`;

    await catalystApp.email().sendMail({
      from_email: "catalystadmin@dsv360.ai",
      to_email: email,
      subject: `[DSV360] ${typeLabel} assigned: ${title || "Untitled"}`,
      content: html,
      html_mode: true,
    });

    console.log(`[NotificationService] Assignment email sent to ${email} for ${typeLabel}: "${title}"`);
  } catch (err) {
    console.error("[NotificationService] Failed to send assignment email:", err?.message || err);
  }
}

module.exports = { sendAssignmentEmail };

const { operationId } = require('../services/cloud-client');

// Call directly from a tap. Refusal or an unavailable template must never
// prevent the underlying action (creating, recording, or accepting).
function request(ids) {
  const tmplIds = [...new Set(ids.filter(Boolean))].slice(0, 3);
  return new Promise((resolve) => {
    if (!tmplIds.length || !wx.requestSubscribeMessage) return resolve([]);
    try {
      wx.requestSubscribeMessage({ tmplIds,
        success: (result) => resolve(tmplIds.filter((id) => result[id] === 'accept')),
        fail: () => resolve([]),
      });
    } catch (_) { resolve([]); }
  });
}
async function personalGrant() {
  const [templateId] = await request([getApp().globalData.reminderTemplateId]);
  return templateId ? { templateId, nonce: operationId() } : null;
}
module.exports = { request, personalGrant };

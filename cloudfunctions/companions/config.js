// Configure only after WeChat approves templates for these recipient/scenario pairs.
// Keep separate IDs for before/overdue/completed so one subscription dialog can
// request all three. Do not silently reuse the owner's personal reminder template.
module.exports = {
  miniprogramState: 'trial',
  templates: {
    before: { id: '', fields: {} },
    overdue: { id: '', fields: {} },
    completed: { id: '', fields: {} },
    nudge: { id: '', fields: {} },
  },
};

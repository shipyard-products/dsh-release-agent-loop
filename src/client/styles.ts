export const RELEASE_LOOP_CSS = `
.dsh-release-loop-card {
  border: 1px solid var(--border-color, #2a2f3a);
  border-radius: 12px;
  padding: 16px;
  margin-top: 12px;
  background: var(--bg-secondary, rgba(15, 23, 42, 0.03));
}
.dsh-release-loop-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.dsh-release-loop-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}
.dsh-release-loop-subtitle {
  margin: 4px 0 0;
  font-size: 12px;
  opacity: 0.78;
}
.dsh-release-loop-pills {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 10px;
}
.dsh-release-loop-pill {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid var(--border-color, #334155);
}
.dsh-release-loop-pill.is-ready {
  border-color: #16a34a;
  color: #16a34a;
}
.dsh-release-loop-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 10px;
  margin-top: 12px;
}
.dsh-release-loop-tpl {
  border: 1px solid var(--border-color, #334155);
  border-radius: 10px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.dsh-release-loop-tpl-id {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  opacity: 0.75;
}
.dsh-release-loop-btn {
  min-height: 44px;
  max-width: 100%;
  overflow-wrap: anywhere;
  white-space: normal;
  border: 1px solid var(--border-color, #475569);
  border-radius: 8px;
  padding: 6px 10px;
  font-size: 12px;
  cursor: pointer;
  background: transparent;
  color: inherit;
}
.dsh-release-loop-runs {
  margin-top: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.dsh-release-loop-run {
  border: 1px dashed var(--border-color, #334155);
  border-radius: 8px;
  padding: 10px;
  font-size: 12px;
}
.dsh-release-loop-platforms {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 6px;
}
`

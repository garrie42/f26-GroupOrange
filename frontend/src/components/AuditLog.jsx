
import { useEffect, useMemo, useRef, useState } from "react";
import { apiFetch } from "../api/client";

const ACTION_TYPES = [
  "LOGIN",
  "LOGIN_FAILED",
  "LOGOUT",
  "RECORD_UPLOAD",
  "RECORD_ACCESS",
  "REFERRAL_CREATE",
  "REFERRAL_STATUS_CHANGE",
  "CONSENT_GRANT",
  "CONSENT_REVOKE",
  "ACCESS_GRANT",
  "ACCESS_REVOKE",
  "ACCESS_CREDENTIALS_READ",
  "ROLE_CHANGE",
  "ACCOUNT_LOCKOUT",
  "REFERRAL_STALE",
  "REFERRAL_ESCALATED",
];

const COLUMNS = [
  { key: "timestamp", label: "Timestamp", width: "18%" },
  { key: "actionType", label: "Action", width: "17%" },
  { key: "userId", label: "User ID", width: "22%" },
  { key: "ipAddress", label: "IP Address", width: "10%" },
  { key: "resourceId", label: "Resource ID", width: "33%" },
];

const PAGE_SIZE = 20;

const emptyFilters = {
  actionType: "",
  userId: "",
  startDate: "",
  endDate: "",
};

function formatAction(action) {
  return (action || "").replaceAll("_", " ");
}

function displayValue(log, key) {
  if (key === "timestamp") {
    return new Date(log.timestamp).toLocaleString();
  }

  if (key === "actionType") {
    return formatAction(log.actionType);
  }

  if (key === "userId") {
    return log.userId ?? "System";
  }

  return log[key] ?? "N/A";
}

export default function AuditLog() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");

  const [filters, setFilters] = useState({ ...emptyFilters });
  const [appliedFilters, setAppliedFilters] = useState({
    ...emptyFilters,
  });

  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  });

  const [copiedId, setCopiedId] = useState(null);

  // Column sorting/filtering affects the current page only.
  const [activeColumn, setActiveColumn] = useState(null);
  const [sort, setSort] = useState({
    key: "timestamp",
    direction: "desc",
  });
  const [columnFilters, setColumnFilters] = useState({});
  const [filterInput, setFilterInput] = useState("");

  const menuRef = useRef(null);

  useEffect(() => {
    let active = true;

    async function loadLogs() {
      setLoading(true);
      setError("");

      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_SIZE),
      });

      if (appliedFilters.actionType) {
        params.set("actionType", appliedFilters.actionType);
      }

      if (appliedFilters.userId.trim()) {
        params.set("userId", appliedFilters.userId.trim());
      }

      if (appliedFilters.startDate) {
        params.set(
          "startDate",
          new Date(
            `${appliedFilters.startDate}T00:00:00`
          ).toISOString()
        );
      }

      if (appliedFilters.endDate) {
        params.set(
          "endDate",
          new Date(
            `${appliedFilters.endDate}T23:59:59.999`
          ).toISOString()
        );
      }

      try {
        const data = await apiFetch(
          `/api/audit-logs?${params.toString()}`
        );

        if (active) {
          setLogs(data.logs ?? []);
          setPagination(data.pagination);
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Failed to load audit logs.");
          setLogs([]);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadLogs();

    return () => {
      active = false;
    };
  }, [page, appliedFilters]);

  // Close the dropdown when clicking outside or pressing Escape.
  useEffect(() => {
    if (!activeColumn) return;

    function handleOutsideClick(event) {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target)
      ) {
        setActiveColumn(null);
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") {
        setActiveColumn(null);
      }
    }

    document.addEventListener("pointerdown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener(
        "pointerdown",
        handleOutsideClick
      );
      document.removeEventListener("keydown", handleEscape);
    };
  }, [activeColumn]);

  const displayedLogs = useMemo(() => {
    const filtered = logs.filter((log) =>
      Object.entries(columnFilters).every(([key, value]) => {
        if (!value) return true;

        const actual = String(
          displayValue(log, key)
        ).toLowerCase();

        if (key === "actionType") {
          return actual === formatAction(value).toLowerCase();
        }

        return actual.includes(value.toLowerCase());
      })
    );

    return [...filtered].sort((a, b) => {
      let comparison;

      if (sort.key === "timestamp") {
        comparison =
          new Date(a.timestamp).getTime() -
          new Date(b.timestamp).getTime();
      } else {
        comparison = String(
          displayValue(a, sort.key)
        ).localeCompare(
          String(displayValue(b, sort.key)),
          undefined,
          { numeric: true, sensitivity: "base" }
        );
      }

      return sort.direction === "asc"
        ? comparison
        : -comparison;
    });
  }, [logs, columnFilters, sort]);

  function updateFilter(name, value) {
    setFilters((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function resetColumnControls() {
    setColumnFilters({});
    setSort({
      key: "timestamp",
      direction: "desc",
    });
    setActiveColumn(null);
    setFilterInput("");
  }

  function applyFilters(event) {
    event.preventDefault();

    if (
      filters.startDate &&
      filters.endDate &&
      filters.startDate > filters.endDate
    ) {
      setFormError("Start date cannot be after end date.");
      return;
    }

    setFormError("");
    setPage(1);
    setAppliedFilters({ ...filters });
    resetColumnControls();
  }

  function resetFilters() {
    setFilters({ ...emptyFilters });
    setAppliedFilters({ ...emptyFilters });
    setPage(1);
    setFormError("");
    resetColumnControls();
  }

  function toggleColumn(key) {
    if (activeColumn === key) {
      setActiveColumn(null);
      return;
    }

    setActiveColumn(key);
    setFilterInput(columnFilters[key] ?? "");
  }

  function applyColumnFilter() {
    setColumnFilters((previous) => ({
      ...previous,
      [activeColumn]: filterInput.trim(),
    }));
    setActiveColumn(null);
  }

  function clearColumnFilter() {
    setColumnFilters((previous) => {
      const updated = { ...previous };
      delete updated[activeColumn];
      return updated;
    });

    setFilterInput("");
    setActiveColumn(null);
  }

  function sortColumn(direction) {
    setSort({
      key: activeColumn,
      direction,
    });
    setActiveColumn(null);
  }

  async function copyResourceId(id) {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(id);
    } catch {
      setError("Unable to copy Resource ID.");
    }
  }

  const inputStyle = {
    padding: "10px",
    border: "1px solid #dbe8f3",
    borderRadius: "6px",
    backgroundColor: "#ffffff",
    color: "#102c48",
    width: "100%",
    boxSizing: "border-box",
    fontSize: "14px",
  };

  const labelStyle = {
    display: "block",
    marginBottom: "7px",
    fontWeight: "600",
    fontSize: "14px",
    color: "#102c48",
  };

  const cellStyle = {
    padding: "14px 12px",
    borderBottom: "1px solid #dbe8f3",
    textAlign: "left",
    fontSize: "13px",
    color: "#102c48",
    verticalAlign: "middle",
    overflowWrap: "anywhere",
  };

  const buttonStyle = {
    padding: "10px 16px",
    borderRadius: "6px",
    border: "1px solid #dbe8f3",
    cursor: "pointer",
    fontWeight: "600",
  };

  const menuButtonStyle = {
    padding: "8px 10px",
    border: "1px solid #dbe8f3",
    borderRadius: "5px",
    backgroundColor: "#ffffff",
    color: "#102c48",
    cursor: "pointer",
    fontSize: "12px",
    fontWeight: "600",
  };

  return (
    <section style={{ color: "#102c48" }}>
      <h2 style={{ marginBottom: "8px" }}>Audit Logs</h2>

      <p style={{ color: "#64748b", marginBottom: "24px" }}>
        View and filter system activity.
      </p>

      {/* Existing database-wide filters */}
      <form onSubmit={applyFilters}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(4, minmax(0, 1fr))",
            gap: "14px",
            marginBottom: "16px",
            textAlign: "left",
          }}
        >
          <div>
            <label htmlFor="audit-action" style={labelStyle}>
              Action Type
            </label>

            <select
              id="audit-action"
              value={filters.actionType}
              onChange={(event) =>
                updateFilter("actionType", event.target.value)
              }
              style={inputStyle}
            >
              <option value="">All Actions</option>
              {ACTION_TYPES.map((action) => (
                <option key={action} value={action}>
                  {formatAction(action)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="audit-user" style={labelStyle}>
              User ID
            </label>

            <input
              id="audit-user"
              type="text"
              placeholder="Enter full user ID"
              value={filters.userId}
              onChange={(event) =>
                updateFilter("userId", event.target.value)
              }
              style={inputStyle}
            />
          </div>

          <div>
            <label htmlFor="audit-start" style={labelStyle}>
              Start Date
            </label>

            <input
              id="audit-start"
              type="date"
              value={filters.startDate}
              onChange={(event) =>
                updateFilter("startDate", event.target.value)
              }
              style={inputStyle}
            />
          </div>

          <div>
            <label htmlFor="audit-end" style={labelStyle}>
              End Date
            </label>

            <input
              id="audit-end"
              type="date"
              value={filters.endDate}
              onChange={(event) =>
                updateFilter("endDate", event.target.value)
              }
              style={inputStyle}
            />
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            gap: "10px",
            marginBottom: "24px",
            flexWrap: "wrap",
          }}
        >
          <button
            type="submit"
            style={{
              ...buttonStyle,
              backgroundColor: "#205481",
              color: "#ffffff",
              borderColor: "#205481",
            }}
          >
            Apply Filters
          </button>

          <button
            type="button"
            onClick={resetFilters}
            style={{
              ...buttonStyle,
              backgroundColor: "#ffffff",
              color: "#102c48",
            }}
          >
            Reset Filters
          </button>
        </div>
      </form>

      {formError && (
        <p role="alert" style={{ color: "#b91c1c" }}>
          {formError}
        </p>
      )}

      {error && (
        <p role="alert" style={{ color: "#b91c1c" }}>
          {error}
        </p>
      )}

      {loading && <p>Loading audit logs...</p>}

      {!loading && !error && (
        <>
          <p
            style={{
              fontSize: "14px",
              marginBottom: "16px",
              color: "#102c48",
            }}
          >
            {pagination.total} matching audit log entries
          </p>

          {/* Audit log table */}
          <div
            style={{
              overflowX: "auto",
              border: "1px solid #dbe8f3",
              borderRadius: "8px",
            }}
          >
            <table
              style={{
                width: "100%",
                tableLayout: "fixed",
                borderCollapse: "collapse",
                backgroundColor: "#ffffff",
                color: "#102c48",
              }}
            >
              <colgroup>
                {COLUMNS.map((column) => (
                  <col
                    key={column.key}
                    style={{ width: column.width }}
                  />
                ))}
              </colgroup>

              <thead>
                <tr style={{ backgroundColor: "#dbe8f3" }}>
                  {COLUMNS.map((column) => (
                    <th
                      key={column.key}
                      style={{
                        ...cellStyle,
                        position: "relative",
                        overflow: "visible",
                      }}
                    >
                      <div
                        ref={
                          activeColumn === column.key
                            ? menuRef
                            : null
                        }
                        style={{
                          position: "relative",
                        }}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            toggleColumn(column.key)
                          }
                          aria-label={`Sort or filter ${column.label}`}
                          aria-expanded={
                            activeColumn === column.key
                          }
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent:
                              "space-between",
                            gap: "6px",
                            width: "100%",
                            background: "transparent",
                            border: "none",
                            padding: "4px 0",
                            color: "#102c48",
                            cursor: "pointer",
                            fontWeight: "700",
                            fontSize: "13px",
                            textAlign: "left",
                          }}
                        >
                          <span>{column.label}</span>

                          <span
                            aria-hidden="true"
                            style={{
                              color:
                                columnFilters[column.key]
                                  ? "#205481"
                                  : "#334155",
                            }}
                          >
                            {columnFilters[column.key]
                              ? "▼"
                              : sort.key === column.key
                                ? sort.direction === "asc"
                                  ? "↑"
                                  : "↓"
                                : "⌄"}
                          </span>
                        </button>

                        {/* Dropdown anchored to this header */}
                        {activeColumn === column.key && (
                          <div
                            role="group"
                            aria-label={`${column.label} options`}
                            style={{
                              position: "absolute",
                              top: "100%",
                              left:
                                column.key === "resourceId"
                                  ? "auto"
                                  : "0",
                              right:
                                column.key === "resourceId"
                                  ? "0"
                                  : "auto",
                              width: "230px",
                              maxWidth: "calc(100vw - 32px)",
                              padding: "14px",
                              backgroundColor: "#ffffff",
                              border:
                                "1px solid #dbe8f3",
                              borderRadius: "8px",
                              boxShadow:
                                "0 8px 24px rgba(15,23,42,0.18)",
                              zIndex: 100,
                              textAlign: "left",
                              boxSizing: "border-box",
                            }}
                          >
                            <strong
                              style={{
                                display: "block",
                                marginBottom: "10px",
                                fontSize: "13px",
                              }}
                            >
                              Sort & Filter
                            </strong>

                            <div
                              style={{
                                display: "flex",
                                gap: "8px",
                                marginBottom: "12px",
                              }}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  sortColumn("asc")
                                }
                                style={menuButtonStyle}
                              >
                                {column.key === "timestamp"
                                  ? "Oldest"
                                  : "A → Z"}
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  sortColumn("desc")
                                }
                                style={menuButtonStyle}
                              >
                                {column.key === "timestamp"
                                  ? "Newest"
                                  : "Z → A"}
                              </button>
                            </div>

                            <label
                              htmlFor={`filter-${column.key}`}
                              style={{
                                ...labelStyle,
                                fontSize: "12px",
                              }}
                            >
                              Filter current page
                            </label>

                            {column.key === "actionType" ? (
                              <select
                                id={`filter-${column.key}`}
                                value={filterInput}
                                onChange={(event) =>
                                  setFilterInput(
                                    event.target.value
                                  )
                                }
                                style={inputStyle}
                              >
                                <option value="">
                                  All Actions
                                </option>
                                {ACTION_TYPES.map((action) => (
                                  <option
                                    key={action}
                                    value={action}
                                  >
                                    {formatAction(action)}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                id={`filter-${column.key}`}
                                type="text"
                                value={filterInput}
                                placeholder={
                                  column.key === "timestamp"
                                    ? "Search date or time"
                                    : `Search ${column.label}`
                                }
                                onChange={(event) =>
                                  setFilterInput(
                                    event.target.value
                                  )
                                }
                                onKeyDown={(event) => {
                                  if (
                                    event.key === "Enter"
                                  ) {
                                    applyColumnFilter();
                                  }
                                }}
                                style={inputStyle}
                              />
                            )}

                            <div
                              style={{
                                display: "flex",
                                justifyContent:
                                  "flex-end",
                                gap: "8px",
                                marginTop: "12px",
                              }}
                            >
                              <button
                                type="button"
                                onClick={clearColumnFilter}
                                style={menuButtonStyle}
                              >
                                Clear
                              </button>

                              <button
                                type="button"
                                onClick={applyColumnFilter}
                                style={{
                                  ...menuButtonStyle,
                                  backgroundColor:
                                    "#205481",
                                  borderColor:
                                    "#205481",
                                  color: "#ffffff",
                                }}
                              >
                                Apply
                              </button>
                            </div>

                            <p
                              style={{
                                marginTop: "10px",
                                marginBottom: 0,
                                fontSize: "11px",
                                color: "#64748b",
                                fontWeight: "400",
                              }}
                            >
                              Applies to this page only
                            </p>
                          </div>
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {displayedLogs.map((log) => (
                  <tr key={log.logId}>
                    <td style={cellStyle}>
                      {new Date(
                        log.timestamp
                      ).toLocaleString()}
                    </td>

                    <td style={cellStyle}>
                      {formatAction(log.actionType)}
                    </td>

                    <td
                      style={cellStyle}
                      title={log.userId ?? ""}
                    >
                      {log.userId ?? "System"}
                    </td>

                    <td style={cellStyle}>
                      {log.ipAddress ?? "N/A"}
                    </td>

                    <td style={cellStyle}>
                      {log.resourceId ? (
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent:
                              "space-between",
                            flexWrap: "wrap",
                            gap: "8px",
                            minWidth: 0,
                          }}
                        >
                          <span
                            style={{
                              overflowWrap: "anywhere",
                              flex: "1 1 150px",
                              minWidth: 0,
                            }}
                          >
                            {log.resourceId}
                          </span>

                          <button
                            type="button"
                            onClick={() =>
                              copyResourceId(log.resourceId)
                            }
                            title="Copy full Resource ID"
                            aria-label={`Copy Resource ID ${log.resourceId}`}
                            style={{
                              padding: "6px 10px",
                              borderRadius: "5px",
                              border:
                                "1px solid #dbe8f3",
                              backgroundColor: "#ffffff",
                              color: "#205481",
                              cursor: "pointer",
                              fontSize: "12px",
                              fontWeight: "600",
                              flexShrink: 0,
                            }}
                          >
                            {copiedId === log.resourceId
                              ? "Copied"
                              : "Copy"}
                          </button>
                        </div>
                      ) : (
                        "N/A"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {displayedLogs.length === 0 && (
            <p
              style={{
                padding: "20px",
                color: "#102c48",
              }}
            >
              No audit logs match the selected filters
              on this page.
            </p>
          )}

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                marginTop: "24px",
                flexWrap: "wrap",
              }}
            >
              <button
                type="button"
                disabled={page === 1}
                onClick={() => {
                  setPage((previous) => previous - 1);
                  setActiveColumn(null);
                }}
                style={{
                  ...buttonStyle,
                  opacity: page === 1 ? 0.5 : 1,
                }}
              >
                Previous
              </button>

              <span style={{ fontSize: "14px" }}>
                Page {pagination.page} of{" "}
                {pagination.totalPages}
              </span>

              <button
                type="button"
                disabled={
                  page >= pagination.totalPages
                }
                onClick={() => {
                  setPage((previous) => previous + 1);
                  setActiveColumn(null);
                }}
                style={{
                  ...buttonStyle,
                  opacity:
                    page >= pagination.totalPages
                      ? 0.5
                      : 1,
                }}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

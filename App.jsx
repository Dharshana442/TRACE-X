import { useEffect, useState } from "react";

import {
  Shield, LayoutDashboard, ScanSearch, Fingerprint,
  Search, Activity, Users, Bell, Upload, FileVideo,
  Trash2, CheckCircle, Film, Download
} from "lucide-react";

import "./App.css";

const API = "https://trace-x-backend-29et.onrender.com";

const menuItems = [
  { name: "Dashboard", icon: LayoutDashboard },
  { name: "Content Scanner", icon: ScanSearch },
  { name: "Watermark Studio", icon: Fingerprint },
  { name: "Leak Investigation", icon: Search },
  { name: "Tampering Analysis", icon: Activity },
  { name: "Website Monitoring", icon: Shield },
  { name: "Recipients", icon: Users },
];

function isSafeUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function App() {
  const [backendStatus, setBackendStatus] = useState("Checking...");
  const [activePage, setActivePage] = useState("Dashboard");

  // Registered content
  const [content, setContent] = useState(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem("tracex-content"));
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [title, setTitle] = useState("");
  const [owner, setOwner] = useState("");
  const [type, setType] = useState("Movie");
  const [file, setFile] = useState(null);
  const [message, setMessage] = useState("");

  // Recipient records
  const [recipients, setRecipients] = useState(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem("tracex-recipients"));
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  // Watermark Studio
  const [selectedContent, setSelectedContent] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [recipientRole, setRecipientRole] = useState("Movie Editor");
  const [watermarkFile, setWatermarkFile] = useState(null);
  const [watermarkMessage, setWatermarkMessage] = useState("");
  const [watermarkLoading, setWatermarkLoading] = useState(false);
  const [watermarkDownload, setWatermarkDownload] = useState("");

  // Leak Investigation
  const [investigationFile, setInvestigationFile] = useState(null);
  const [investigating, setInvestigating] = useState(false);
  const [investigationMessage, setInvestigationMessage] = useState("");
  const [investigationResult, setInvestigationResult] = useState(null);

  // Tampering Analysis
  const [originalFile, setOriginalFile] = useState(null);
  const [suspiciousFile, setSuspiciousFile] = useState(null);
  const [tamperingResult, setTamperingResult] = useState(null);
  const [tamperingLoading, setTamperingLoading] = useState(false);
  const [tamperingMessage, setTamperingMessage] = useState("");

  // Website Monitoring
  const [monitoredSites, setMonitoredSites] = useState(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem("traceX_monitoredSites") || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [siteUrl, setSiteUrl] = useState("");
  const [siteWatermark, setSiteWatermark] = useState("");
  const [siteNote, setSiteNote] = useState("");

  // Live Website Monitoring (backend scan)
  const [scanUrl, setScanUrl] = useState("");
  const [scanLoading, setScanLoading] = useState(false);
  const [scanMessage, setScanMessage] = useState("");
  const [scanResult, setScanResult] = useState(null);
  const [scanHistory, setScanHistory] = useState([]);

  // Backend health
  useEffect(() => {
    let active = true;

    fetch(`${API}/health`)
      .then((response) => {
        if (!response.ok) throw new Error("Backend unavailable");
        return response.json();
      })
      .then((data) => {
        if (active) setBackendStatus(data.status);
      })
      .catch(() => {
        if (active) setBackendStatus("Offline");
      });

    return () => {
      active = false;
    };
  }, []);

  // Keep local records saved
  useEffect(() => {
    try {
      localStorage.setItem("tracex-content", JSON.stringify(content));
    } catch {
      // Ignore storage quota errors
    }
  }, [content]);

  useEffect(() => {
    try {
      localStorage.setItem("tracex-recipients", JSON.stringify(recipients));
    } catch {
      // Ignore storage quota errors
    }
  }, [recipients]);

  // Register original content
  function registerContent(e) {
    e.preventDefault();

    if (!title.trim() || !owner.trim() || !file) {
      setMessage("Please complete all fields and select a media file.");
      return;
    }

    const newContent = {
      id: "TX-CONTENT-" + Date.now().toString().slice(-6),
      title: title.trim(),
      owner: owner.trim(),
      type,
      filename: file.name,
      date: new Date().toLocaleDateString(),
    };

    setContent((previous) => [newContent, ...previous]);

    setTitle("");
    setOwner("");
    setType("Movie");
    setFile(null);
    e.currentTarget.reset();

    setMessage(
      "Content details registered. The original file is currently stored only in this browser."
    );
  }

  function deleteContent(id) {
    setContent((previous) =>
      previous.filter((item) => item.id !== id)
    );
  }

  // Assign and embed a unique watermark
  async function assignWatermark(e) {
    e.preventDefault();

    if (!selectedContent || !recipientName.trim() || !watermarkFile) {
      setWatermarkMessage(
        "Select content, enter a recipient name and upload a video."
      );
      return;
    }

    const assignedContent = content.find(
      (item) => item.id === selectedContent
    );

    if (!assignedContent) {
      setWatermarkMessage("Please select valid registered content.");
      return;
    }

    const newRecipient = {
      id: "TX-WM-" + Date.now().toString().slice(-6),
      contentId: assignedContent.id,
      contentTitle: assignedContent.title,
      name: recipientName.trim(),
      role: recipientRole,
      date: new Date().toLocaleDateString(),
    };

    const form = e.currentTarget;

    setWatermarkLoading(true);
    setWatermarkMessage("Embedding watermark into your video...");
    setWatermarkDownload("");

    try {
      // First, embed the watermark into the uploaded video
      const formData = new FormData();
      formData.append("file", watermarkFile);
      formData.append("watermark_id", newRecipient.id);

      const watermarkResponse = await fetch(`${API}/watermark`, {
        method: "POST",
        body: formData,
      });

      const watermarkData = await watermarkResponse.json();

      if (!watermarkResponse.ok) {
        throw new Error(
          watermarkData.detail || "Watermark embedding failed."
        );
      }

      // Save the recipient record in the backend
      const recipientResponse = await fetch(`${API}/recipients`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(newRecipient),
      });

      const recipientData = await recipientResponse.json();

      if (!recipientResponse.ok) {
        throw new Error(
          recipientData.detail || "Could not save recipient record."
        );
      }

      const savedRecipient =
        recipientData && typeof recipientData === "object" && recipientData.id
          ? recipientData
          : newRecipient;

      setRecipients((previous) => [savedRecipient, ...previous]);
      setRecipientName("");
      setWatermarkFile(null);
      form.reset();

      const downloadUrl = watermarkData.download_url
        ? watermarkData.download_url.startsWith("http")
          ? watermarkData.download_url
          : `${API}${watermarkData.download_url}`
        : "";

      setWatermarkDownload(isSafeUrl(downloadUrl) ? downloadUrl : "");

      setWatermarkMessage(
        "Watermark embedded and recipient record saved successfully!"
      );
    } catch (error) {
      setWatermarkMessage(error.message);
    } finally {
      setWatermarkLoading(false);
    }
  }

  // Investigate a suspicious video
  async function investigateVideo(e) {
    e.preventDefault();

    if (!investigationFile) {
      setInvestigationMessage("Please select a suspicious video.");
      return;
    }

    setInvestigating(true);
    setInvestigationMessage("Extracting watermark...");
    setInvestigationResult(null);

    try {
      const formData = new FormData();
      formData.append("file", investigationFile);

      const extractResponse = await fetch(
        `${API}/extract-watermark`,
        {
          method: "POST",
          body: formData,
        }
      );

      const extracted = await extractResponse.json();

      if (!extractResponse.ok) {
        throw new Error(
          extracted.detail || "Watermark extraction failed."
        );
      }

      if (
        extracted.status !== "success" ||
        !extracted.watermark_id
      ) {
        throw new Error(
          extracted.message || "No watermark recovered."
        );
      }

      setInvestigationMessage("Identifying authorised recipient...");

      const identifyResponse = await fetch(
        `${API}/identify-recipient`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            watermark_id: extracted.watermark_id,
          }),
        }
      );

      const identified = await identifyResponse.json();

      if (!identifyResponse.ok) {
        throw new Error(
          identified.detail || "Recipient lookup failed."
        );
      }

      setInvestigationResult({
        watermark_id: extracted.watermark_id,
        ...identified,
      });

      setInvestigationMessage(
        identified.status === "matched"
          ? "Investigation completed. Recipient record matched."
          : "Watermark recovered, but no recipient record matched."
      );
    } catch (error) {
      setInvestigationMessage(error.message);
    } finally {
      setInvestigating(false);
    }
  }

  // Compare original and suspicious videos
  async function analyzeTampering(e) {
    e.preventDefault();

    if (!originalFile || !suspiciousFile) {
      setTamperingMessage("Please upload both videos.");
      return;
    }

    setTamperingLoading(true);
    setTamperingMessage("Comparing video properties and frames...");
    setTamperingResult(null);

    try {
      const formData = new FormData();
      formData.append("original_file", originalFile);
      formData.append("suspicious_file", suspiciousFile);

      const response = await fetch(
        `${API}/analyze-tampering`,
        {
          method: "POST",
          body: formData,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Analysis failed.");
      }

      setTamperingResult(data);
      setTamperingMessage("Video comparison completed successfully.");
    } catch (error) {
      setTamperingMessage(error.message);
    } finally {
      setTamperingLoading(false);
    }
  }

  // Load previous website scan results when Website Monitoring is opened
  useEffect(() => {
    if (activePage !== "Website Monitoring") return;

    let active = true;

    fetch(`${API}/website-monitoring/history`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.detail || "Could not load scan history.");
        }
        if (active) {
          setScanHistory(Array.isArray(data) ? data : data.history || []);
        }
      })
      .catch(() => {
        // Keep the page usable even if scan history is temporarily unavailable.
        if (active) setScanHistory([]);
      });

    return () => {
      active = false;
    };
  }, [activePage]);

  // Check whether a public website is reachable
  async function scanWebsite(e) {
    e.preventDefault();

    const trimmedUrl = scanUrl.trim();
    if (!trimmedUrl) {
      setScanMessage("Please enter a website URL.");
      return;
    }

    let normalizedUrl = trimmedUrl;
    if (!/^https?:\/\//i.test(normalizedUrl)) {
      normalizedUrl = `https://${normalizedUrl}`;
    }

    if (!isSafeUrl(normalizedUrl)) {
      setScanMessage("Please enter a valid http:// or https:// website URL.");
      return;
    }

    setScanLoading(true);
    setScanMessage("Checking website...");
    setScanResult(null);

    try {
      const response = await fetch(`${API}/website-monitoring/scan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: normalizedUrl }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || "Website scan failed.");
      }

      setScanResult(data);
      setScanMessage(data.message || "Website check completed.");
      setScanUrl("");

      const historyResponse = await fetch(`${API}/website-monitoring/history`);
      if (historyResponse.ok) {
        const historyData = await historyResponse.json();
        setScanHistory(
          Array.isArray(historyData) ? historyData : historyData.history || []
        );
      }
    } catch (error) {
      setScanMessage(
        `${error.message} Make sure the TRACE-X backend is running and the website-monitoring scan endpoint is available.`
      );
    } finally {
      setScanLoading(false);
    }
  }

  // Register a suspicious website for manual investigation
  function addMonitoredSite(e) {
    e.preventDefault();

    const url = siteUrl.trim();

    if (!isSafeUrl(url)) {
      alert("Enter a valid URL starting with http:// or https://");
      return;
    }

    const newSite = {
      id: Date.now(),
      url,
      watermarkId: siteWatermark.trim() || "Not linked",
      note: siteNote.trim() || "No additional notes",
      status: "Pending",
      date: new Date().toLocaleString()
    };

    const updatedSites = [newSite, ...monitoredSites];
    setMonitoredSites(updatedSites);
    try {
      localStorage.setItem("traceX_monitoredSites", JSON.stringify(updatedSites));
    } catch {
      // Ignore storage quota errors
    }

    setSiteUrl("");
    setSiteWatermark("");
    setSiteNote("");
    alert("Suspicious website registered successfully!");
  }

  function updateSiteStatus(id, status) {
    const updatedSites = monitoredSites.map((site) =>
      site.id === id ? { ...site, status } : site
    );

    setMonitoredSites(updatedSites);
    try {
      localStorage.setItem("traceX_monitoredSites", JSON.stringify(updatedSites));
    } catch {
      // Ignore storage quota errors
    }
  }

  function deleteMonitoredSite(id) {
    const updatedSites = monitoredSites.filter((site) => site.id !== id);

    setMonitoredSites(updatedSites);
    try {
      localStorage.setItem("traceX_monitoredSites", JSON.stringify(updatedSites));
    } catch {
      // Ignore storage quota errors
    }
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <Shield size={25} />
          </div>

          <div>
            <h2>TRACE<span>-X</span></h2>
            <small>INTELLIGENCE SYSTEM</small>
          </div>
        </div>

        <p className="menu-label">MAIN MENU</p>

        <nav>
          {menuItems.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.name}
                type="button"
                className={`nav-item ${
                  activePage === item.name ? "active" : ""
                }`}
                onClick={() => setActivePage(item.name)}
              >
                <Icon size={19} />
                <span>{item.name}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="system-status">
            <span className="status-dot"></span>
            SYSTEM ONLINE
          </div>
          <p>TRACE-X v1.0.0</p>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <p className="breadcrumb">
              TRACE-X / {activePage.toUpperCase()}
            </p>
            <h3>{activePage}</h3>
          </div>

          <div className="top-actions">
            <div className="backend-status">
              <span
                className={`status-dot ${
                  backendStatus === "healthy" ? "" : "offline"
                }`}
              ></span>
              Backend: {backendStatus}
            </div>

            <button type="button" className="icon-button">
              <Bell size={19} />
            </button>

            <div className="profile">
              <div className="avatar">TX</div>
              <div>
                <strong>Administrator</strong>
                <small>Content Owner</small>
              </div>
            </div>
          </div>
        </header>

        {/* DASHBOARD */}
        {activePage === "Dashboard" && (
          <>
            <section className="welcome">
              <div>
                <p className="eyebrow">
                  CONTENT PROTECTION INTELLIGENCE
                </p>

                <h1>
                  Protect your content.<br />
                  <span>Trace every leak.</span>
                </h1>

                <p className="welcome-text">
                  Register original media, protect authorised copies
                  and investigate suspicious leaks.
                </p>

                <button
                  type="button"
                  className="primary-button"
                  onClick={() => setActivePage("Content Scanner")}
                >
                  <ScanSearch size={18} /> Register Content
                </button>
              </div>

              <div className="hero-shield">
                <Shield size={125} />
              </div>
            </section>

            <section className="stats-grid">
              <StatCard
                title="Registered Content"
                value={content.length}
                note="Movies & music"
                icon={FileVideo}
              />

              <StatCard
                title="Watermarked Copies"
                value={recipients.length}
                note="Recipient-specific IDs"
                icon={Fingerprint}
              />

              <StatCard
                title="Detected Matches"
                value="00"
                note="Investigation records"
                icon={Search}
              />

              <StatCard
                title="Active Recipients"
                value={recipients.length}
                note="Authorised assignments"
                icon={Users}
              />
            </section>

            <section className="panel">
              <h3>Recently Registered Content</h3>
              <p className="muted">Your registered media library</p>

              <ContentTable
                content={content}
                onDelete={deleteContent}
              />
            </section>
          </>
        )}

        {/* CONTENT SCANNER */}
        {activePage === "Content Scanner" && (
          <section className="panel workspace">
            <p className="eyebrow">CONTENT REGISTRATION MODULE</p>
            <h2>Register Original Content</h2>

            <p className="muted">
              Add original media details to your protected content library.
            </p>

            <form className="scanner-form" onSubmit={registerContent}>
              <label htmlFor="content-title">Content Title</label>
              <input
                id="content-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter movie or song title"
              />

              <label htmlFor="content-owner">Content Owner / Production House</label>
              <input
                id="content-owner"
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                placeholder="Enter owner or company name"
              />

              <label htmlFor="content-type">Media Type</label>
              <select
                id="content-type"
                value={type}
                onChange={(e) => setType(e.target.value)}
              >
                <option>Movie</option>
                <option>Song</option>
              </select>

              <label>Upload Original Media</label>
              <label className="upload-area">
                <Upload size={32} />

                <h3>
                  {file ? file.name : "Choose your original file"}
                </h3>

                <p>Select the original media file.</p>
                <span className="upload-button">Browse Files</span>

                <input
                  type="file"
                  accept="video/*,audio/*"
                  onChange={(e) =>
                    setFile(e.target.files?.[0] || null)
                  }
                />
              </label>

              <button
                className="primary-button register-button"
                type="submit"
              >
                <Shield size={17} /> Register Protected Content
              </button>

              {message && <p className="form-message">{message}</p>}
            </form>
          </section>
        )}

        {/* WATERMARK STUDIO */}
        {activePage === "Watermark Studio" && (
          <section className="panel workspace">
            <p className="eyebrow">RECIPIENT SECURITY MODULE</p>
            <h2>Watermark Studio</h2>

            <p className="muted">
              Embed a unique tracking identity into each authorised video copy.
            </p>

            <form className="scanner-form" onSubmit={assignWatermark}>
              <label htmlFor="watermark-content">Select Registered Content</label>

              <select
                id="watermark-content"
                value={selectedContent}
                onChange={(e) => setSelectedContent(e.target.value)}
              >
                <option value="">Choose a movie</option>

                {content.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title} ({item.type})
                  </option>
                ))}
              </select>

              <label htmlFor="recipient-name">Recipient Name</label>
              <input
                id="recipient-name"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="E.g. ABC Film Distribution"
              />

              <label htmlFor="recipient-role">Recipient Role</label>
              <select
                id="recipient-role"
                value={recipientRole}
                onChange={(e) => setRecipientRole(e.target.value)}
              >
                <option>Movie Editor</option>
                <option>Distributor</option>
                <option>OTT Platform</option>
                <option>Reviewer</option>
                <option>Music Label</option>
                <option>Other</option>
              </select>

              <label>Upload Video Copy</label>
              <label className="upload-area">
                <Upload size={30} />

                <h3>
                  {watermarkFile
                    ? watermarkFile.name
                    : "Choose video to watermark"}
                </h3>

                <p>Upload the video copy for this recipient.</p>
                <span className="upload-button">Browse Files</span>

                <input
                  type="file"
                  accept="video/*"
                  onChange={(e) =>
                    setWatermarkFile(e.target.files?.[0] || null)
                  }
                />
              </label>

              <button
                className="primary-button register-button"
                type="submit"
                disabled={watermarkLoading}
              >
                <Fingerprint size={17} />
                {watermarkLoading
                  ? "Processing..."
                  : "Generate and Embed Watermark"}
              </button>

              {watermarkMessage && (
                <p className="form-message">{watermarkMessage}</p>
              )}

              {watermarkDownload && (
                <a
                  className="primary-button"
                  href={watermarkDownload}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Download size={17} /> Download Watermarked Video
                </a>
              )}
            </form>

            <div className="panel" style={{ marginTop: 28 }}>
              <h3>Recipient Watermark Records</h3>
              <p className="muted">Assigned tracking identities</p>

              <RecipientTable recipients={recipients} />
            </div>
          </section>
        )}

        {/* LEAK INVESTIGATION */}
        {activePage === "Leak Investigation" && (
          <section className="panel workspace">
            <p className="eyebrow">DIGITAL FORENSIC INVESTIGATION</p>
            <h2>Leak Investigation</h2>

            <p className="muted">
              Upload a suspicious video to recover its watermark
              and identify the associated authorised recipient.
            </p>

            <form className="scanner-form" onSubmit={investigateVideo}>
              <label>Upload Suspicious Video</label>

              <label className="upload-area">
                <Upload size={32} />

                <h3>
                  {investigationFile
                    ? investigationFile.name
                    : "Choose suspicious video"}
                </h3>

                <p>Select a previously watermarked video.</p>
                <span className="upload-button">Browse Files</span>

                <input
                  type="file"
                  accept="video/*"
                  onChange={(e) => {
                    setInvestigationFile(e.target.files?.[0] || null);
                    setInvestigationResult(null);
                    setInvestigationMessage("");
                  }}
                />
              </label>

              <button
                className="primary-button register-button"
                type="submit"
                disabled={investigating}
              >
                <Search size={17} />
                {investigating ? "Investigating..." : "Start Investigation"}
              </button>

              {investigationMessage && (
                <p className="form-message">{investigationMessage}</p>
              )}
            </form>

            {investigationResult && (
              <div className="panel" style={{ marginTop: 28 }}>
                <h3>
                  <CheckCircle size={20} /> Investigation Report
                </h3>

                <div className="table-wrapper">
                  <table className="content-table">
                    <tbody>
                      <tr>
                        <th>Watermark ID</th>
                        <td>{investigationResult.watermark_id}</td>
                      </tr>

                      <tr>
                        <th>Status</th>
                        <td>{investigationResult.status}</td>
                      </tr>

                      {investigationResult.status === "matched" ? (
                        <>
                          <tr>
                            <th>Recipient</th>
                            <td>{investigationResult.recipient}</td>
                          </tr>

                          <tr>
                            <th>Role</th>
                            <td>{investigationResult.role}</td>
                          </tr>

                          <tr>
                            <th>Content</th>
                            <td>{investigationResult.content}</td>
                          </tr>
                        </>
                      ) : (
                        <tr>
                          <th>Result</th>
                          <td>No matching recipient record found.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <p className="muted">
                  A match identifies the authorised copy associated
                  with the watermark. It does not prove who personally
                  distributed the video.
                </p>
              </div>
            )}
          </section>
        )}

        {/* TAMPERING ANALYSIS */}
        {activePage === "Tampering Analysis" && (
          <section className="panel workspace">
            <p className="eyebrow">VIDEO FORENSICS MODULE</p>
            <h2>Tampering Analysis</h2>

            <p className="muted">
              Compare an original video with a suspicious copy
              to identify measurable differences.
            </p>

            <form className="scanner-form" onSubmit={analyzeTampering}>
              <label>Original Video</label>

              <label className="upload-area">
                <Upload size={30} />

                <h3>
                  {originalFile
                    ? originalFile.name
                    : "Select original video"}
                </h3>

                <p>Choose the original reference video.</p>
                <span className="upload-button">Browse Files</span>

                <input
                  type="file"
                  accept="video/*"
                  onChange={(e) => {
                    setOriginalFile(e.target.files?.[0] || null);
                    setTamperingResult(null);
                  }}
                />
              </label>

              <label>Suspicious Video</label>

              <label className="upload-area">
                <Upload size={30} />

                <h3>
                  {suspiciousFile
                    ? suspiciousFile.name
                    : "Select suspicious video"}
                </h3>

                <p>Choose the video you want to investigate.</p>
                <span className="upload-button">Browse Files</span>

                <input
                  type="file"
                  accept="video/*"
                  onChange={(e) => {
                    setSuspiciousFile(e.target.files?.[0] || null);
                    setTamperingResult(null);
                  }}
                />
              </label>

              <button
                className="primary-button register-button"
                type="submit"
                disabled={tamperingLoading}
              >
                <Activity size={18} />
                {tamperingLoading ? "Analyzing..." : "Start Analysis"}
              </button>

              {tamperingMessage && (
                <p className="form-message">{tamperingMessage}</p>
              )}
            </form>

            {tamperingResult && (
              <div className="panel" style={{ marginTop: 28 }}>
                <h3>
                  <CheckCircle size={20} /> Video Analysis Report
                </h3>

                <div className="table-wrapper">
                  <table className="content-table">
                    <tbody>
                      <tr>
                        <th>Original Resolution</th>
                        <td>
                          {tamperingResult.original_video?.width ?? "N/A"} ×{" "}
                          {tamperingResult.original_video?.height ?? "N/A"}
                        </td>
                      </tr>

                      <tr>
                        <th>Suspicious Resolution</th>
                        <td>
                          {tamperingResult.suspicious_video?.width ?? "N/A"} ×{" "}
                          {tamperingResult.suspicious_video?.height ?? "N/A"}
                        </td>
                      </tr>

                      <tr>
                        <th>Original FPS</th>
                        <td>{tamperingResult.original_video?.fps ?? "N/A"}</td>
                      </tr>

                      <tr>
                        <th>Suspicious FPS</th>
                        <td>{tamperingResult.suspicious_video?.fps ?? "N/A"}</td>
                      </tr>

                      <tr>
                        <th>Detected Property Changes</th>
                        <td>
                          {Array.isArray(tamperingResult.changes_detected) &&
                          tamperingResult.changes_detected.length
                            ? tamperingResult.changes_detected.join(", ")
                            : "No property changes detected"}
                        </td>
                      </tr>

                      <tr>
                        <th>Average Frame Difference</th>
                        <td>
                          {tamperingResult.average_frame_difference ?? "N/A"}
                        </td>
                      </tr>

                      <tr>
                        <th>Frames Compared</th>
                        <td>{tamperingResult.samples_compared ?? "N/A"}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <p className="muted">
                  This prototype compares video properties and sampled
                  frames. Differences can result from editing, compression,
                  resizing or other processing. They do not prove piracy
                  or malicious tampering.
                </p>
              </div>
            )}
          </section>
        )}

        {/* RECIPIENTS */}
{activePage === "Recipients" && (
  <section className="panel workspace recipients-page">
    <p className="eyebrow">
      AUTHORISED DISTRIBUTION RECORDS
    </p>

    <h2>Recipients</h2>

    <p className="muted">
      View the authorised recipients and their assigned watermark IDs.
    </p>

    <RecipientTable recipients={recipients} />
  </section>
)}

        {/* WEBSITE MONITORING */}
        {activePage === "Website Monitoring" && (
          <section className="panel workspace">
            <p className="eyebrow">PUBLIC WEB MONITORING</p>
            <h2>Website Monitoring</h2>

            <p className="muted">
              Check whether a public website is reachable and review basic page
              information. This check does not confirm that a website contains
              pirated content.
            </p>

            <div className="panel" style={{ marginTop: 20 }}>
              <h3>Scan a Website</h3>
              <form className="scanner-form" onSubmit={scanWebsite}>
                <label htmlFor="scan-url">Website URL</label>
                <input
                  id="scan-url"
                  type="text"
                  placeholder="example.com"
                  value={scanUrl}
                  onChange={(e) => setScanUrl(e.target.value)}
                  required
                />
                <button
                  className="primary-button register-button"
                  type="submit"
                  disabled={scanLoading}
                >
                  <Search size={17} />
                  {scanLoading ? "Scanning..." : "Scan Website"}
                </button>
              </form>

              {scanMessage && <p className="form-message">{scanMessage}</p>}

              {scanResult && (
                <div className="table-wrapper" style={{ marginTop: 18 }}>
                  <table className="content-table">
                    <tbody>
                      <tr>
                        <th>Website</th>
                        <td>
                          {isSafeUrl(scanResult.url) ? (
                            <a href={scanResult.url} target="_blank" rel="noreferrer">
                              {scanResult.url}
                            </a>
                          ) : (
                            scanResult.url
                          )}
                        </td>
                      </tr>
                      <tr>
                        <th>Availability</th>
                        <td>{scanResult.status || "Checked"}</td>
                      </tr>
                      <tr>
                        <th>HTTP Status</th>
                        <td>{scanResult.http_status ?? "N/A"}</td>
                      </tr>
                      <tr>
                        <th>Page Title</th>
                        <td>{scanResult.page_title || "Not available"}</td>
                      </tr>
                      <tr>
                        <th>Content Type</th>
                        <td>{scanResult.content_type || "Not available"}</td>
                      </tr>
                      <tr>
                        <th>Piracy Detection</th>
                        <td>{scanResult.piracy_detection || "Not performed"}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="panel" style={{ marginTop: 20 }}>
              <h3>Website Scan History</h3>
              {scanHistory.length === 0 ? (
                <p className="muted">No website scans recorded yet.</p>
              ) : (
                <div className="table-wrapper">
                  <table className="content-table">
                    <thead>
                      <tr>
                        <th>WEBSITE</th>
                        <th>STATUS</th>
                        <th>HTTP STATUS</th>
                        <th>PAGE TITLE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {scanHistory.map((item, index) => (
                        <tr key={item.scan_id || item.id || index}>
                          <td>{item.url}</td>
                          <td>{item.status || "Checked"}</td>
                          <td>{item.http_status ?? "N/A"}</td>
                          <td>{item.page_title || "Not available"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <h3 style={{ marginTop: 28 }}>Manual Investigation Register</h3>
            <p className="muted">
              You can also save a suspicious URL with a watermark ID and
              investigation notes for manual follow-up.
            </p>

            <form className="scanner-form" onSubmit={addMonitoredSite}>
              <label htmlFor="site-url">Suspicious Website URL</label>
              <input
                id="site-url"
                type="url"
                placeholder="https://example.com/suspicious-video"
                value={siteUrl}
                onChange={(e) => setSiteUrl(e.target.value)}
                required
              />

              <label htmlFor="site-watermark">Watermark ID (Optional)</label>
              <input
                id="site-watermark"
                type="text"
                placeholder="TX-WM-123456"
                value={siteWatermark}
                onChange={(e) => setSiteWatermark(e.target.value)}
              />

              <label htmlFor="site-note">Investigation Notes</label>
              <textarea
                id="site-note"
                rows="4"
                placeholder="Describe the suspected content or source..."
                value={siteNote}
                onChange={(e) => setSiteNote(e.target.value)}
              />

              <button className="primary-button register-button" type="submit">
                <Shield size={17} /> Register Suspicious Website
              </button>
            </form>

            <div className="panel" style={{ marginTop: 28 }}>
              <div className="section-heading">
                <div>
                  <h3>Monitoring Records</h3>
                  <p className="muted">Saved suspicious website entries</p>
                </div>
                <strong>{monitoredSites.length} Registered</strong>
              </div>

              {monitoredSites.length === 0 ? (
                <div className="empty-state">
                  <Shield size={35} />
                  <p>No suspicious websites registered yet.</p>
                  <small>Add a URL above to begin a manual investigation.</small>
                </div>
              ) : (
                <div className="table-wrapper">
                  <table className="content-table">
                    <thead>
                      <tr>
                        <th>WEBSITE URL</th>
                        <th>WATERMARK ID</th>
                        <th>STATUS</th>
                        <th>DATE</th>
                        <th>ACTION</th>
                      </tr>
                    </thead>
                    <tbody>
                      {monitoredSites.map((site) => (
                        <tr key={site.id}>
                          <td>
                            {isSafeUrl(site.url) ? (
                              <a
                                href={site.url}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                {site.url}
                              </a>
                            ) : (
                              site.url
                            )}
                            <small>{site.note}</small>
                          </td>
                          <td>{site.watermarkId}</td>
                          <td>
                            <select
                              value={site.status}
                              onChange={(e) =>
                                updateSiteStatus(site.id, e.target.value)
                              }
                            >
                              <option value="Pending">Pending</option>
                              <option value="Under Investigation">
                                Under Investigation
                              </option>
                              <option value="Reviewed">Reviewed</option>
                            </select>
                          </td>
                          <td>{site.date}</td>
                          <td>
                            <button
                              type="button"
                              className="delete-button"
                              onClick={() => deleteMonitoredSite(site.id)}
                              aria-label="Delete monitoring record"
                            >
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

function StatCard({ title, value, note, icon: Icon }) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{title}</span>
        <Icon size={21} />
      </div>

      <h2>{value}</h2>
      <small>{note}</small>
    </div>
  );
}

function ContentTable({ content, onDelete }) {
  if (content.length === 0) {
    return (
      <div className="empty-state">
        <Film size={30} />
        <p>No registered content yet.</p>
        <small>Start by adding your first original movie or song.</small>
      </div>
    );
  }

  return (
    <div className="table-wrapper">
      <table className="content-table">
        <thead>
          <tr>
            <th>CONTENT ID</th>
            <th>TITLE</th>
            <th>TYPE</th>
            <th>OWNER</th>
            <th>DATE</th>
            <th>ACTION</th>
          </tr>
        </thead>

        <tbody>
          {content.map((item) => (
            <tr key={item.id}>
              <td>{item.id}</td>
              <td>{item.title}</td>
              <td>{item.type}</td>
              <td>{item.owner}</td>
              <td>{item.date}</td>
              <td>
                <button
                  type="button"
                  className="delete-button"
                  onClick={() => onDelete(item.id)}
                >
                  <Trash2 size={16} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RecipientTable({ recipients }) {
  if (recipients.length === 0) {
    return (
      <div className="empty-state">
        <Fingerprint size={30} />
        <p>No recipient records yet.</p>
        <small>Assign a watermark to create your first record.</small>
      </div>
    );
  }

  return (
    <div className="table-wrapper">
      <table className="content-table">
        <thead>
          <tr>
            <th>WATERMARK ID</th>
            <th>CONTENT</th>
            <th>RECIPIENT</th>
            <th>ROLE</th>
            <th>DATE</th>
          </tr>
        </thead>

        <tbody>
          {recipients.map((item) => (
            <tr key={item.id}>
              <td>{item.id}</td>
              <td>{item.contentTitle}</td>
              <td>{item.name}</td>
              <td>{item.role}</td>
              <td>{item.date}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default App;

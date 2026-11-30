import { useEffect, useRef, useState } from "react";

import {
    Search,
    Plus,
    Trash2,
    PanelLeftClose,
    PanelRightClose,
    FileText,
    Folder,
    Network,
    Settings,
    Star,
    Link,
    Sparkles,
    Eye,
    Pencil
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import {
    getStars,
    createStar,
    updateStar,
    deleteStar
} from "../services/starService";

import { getNebulae } from "../services/nebulaService";

import "./Workspace.css";

function Workspace() {
    const navigate = useNavigate();
    const [notes, setNotes] = useState([]);
    const [nebulae, setNebulae] = useState([]);

    const [activeNoteId, setActiveNoteId] = useState(
        localStorage.getItem("scribbleSpaceActiveNote") || null
    );

    const [searchTerm, setSearchTerm] = useState("");
    const [leftPanelOpen, setLeftPanelOpen] = useState(true);
    const [rightPanelOpen, setRightPanelOpen] = useState(true);

    // Edit or Preview mode
    const [contentMode, setContentMode] = useState("edit");

    const [loading, setLoading] = useState(true);
    const [saveStatus, setSaveStatus] = useState("Loading...");
    const [error, setError] = useState("");

    const skipFirstSave = useRef(true);

    // GET NEBULA ID
    const getNebulaId = (nebula) => {
        if (!nebula) return "";

        if (typeof nebula === "object") {
            return nebula._id || "";
        }

        return nebula;
    };

    // LOAD STARS AND NEBULAE
    useEffect(() => {
        const loadWorkspace = async () => {
            try {
                setLoading(true);

                const starsData = await getStars();

                setNotes(starsData);

                if (starsData.length > 0) {
                    const savedId = localStorage.getItem(
                        "scribbleSpaceActiveNote"
                    );

                    const selectedNote = starsData.find(
                        (note) => note._id === savedId
                    );

                    setActiveNoteId(
                        selectedNote
                            ? selectedNote._id
                            : starsData[0]._id
                    );
                } else {
                    setActiveNoteId(null);
                }

                setSaveStatus("Connected to MongoDB");

                // Load Nebulae separately
                try {
                    const nebulaData = await getNebulae();

                    setNebulae(nebulaData);
                } catch (nebulaError) {
                    console.error(
                        "Failed to load Nebulae:",
                        nebulaError
                    );
                }
            } catch (err) {
                console.error("Failed to load Stars:", err);

                setError(
                    "Unable to load your Stars. Please check your server."
                );

                setSaveStatus("Connection failed");
            } finally {
                setLoading(false);
            }
        };

        loadWorkspace();
    }, []);

    // SAVE SELECTED STAR ID
    useEffect(() => {
        if (activeNoteId) {
            localStorage.setItem(
                "scribbleSpaceActiveNote",
                activeNoteId
            );
        } else {
            localStorage.removeItem("scribbleSpaceActiveNote");
        }
    }, [activeNoteId]);

    // CURRENT SELECTED STAR
    const activeNote = notes.find(
        (note) => note._id === activeNoteId
    );

    // EXTRACT INTERNAL STAR LINKS
    const extractLinkedTitles = (content = "") => {
        const matches = content.matchAll(/\[\[([^\]]+)\]\]/g);

        return Array.from(
            matches,
            (match) => match[1].trim()
        ).filter(Boolean);
    };

    // FIND STARS LINKED FROM THE CURRENT STAR
    const linkedStars = activeNote
        ? extractLinkedTitles(activeNote.content)
            .map((title) =>
                notes.find(
                    (note) =>
                        note.title?.trim().toLowerCase() ===
                        title.toLowerCase()
                )
            )
            .filter(Boolean)
            .filter(
                (note, index, self) =>
                    self.findIndex(
                        (item) => item._id === note._id
                    ) === index
            )
        : [];

    // FIND BACKLINKS TO THE CURRENT STAR
    const backlinks = activeNote
        ? notes.filter(
            (note) =>
                note._id !== activeNoteId &&
                extractLinkedTitles(note.content).some(
                    (title) =>
                        title.toLowerCase() ===
                        (activeNote.title || "")
                            .trim()
                            .toLowerCase()
                )
        )
        : [];

    // OPEN A CONNECTED STAR
    const openConnectedStar = (starId) => {
        setActiveNoteId(starId);
        setContentMode("edit");
    };

    // RENDER CONTENT WITH CLICKABLE INTERNAL LINKS
    const renderLinkedContent = (content = "") => {
        const parts = content.split(/(\[\[[^\]]+\]\])/g);

        return parts.map((part, index) => {
            const match = part.match(/^\[\[([^\]]+)\]\]$/);

            // Normal text
            if (!match) {
                return <span key={index}>{part}</span>;
            }

            const title = match[1].trim();

            // Find the matching Star
            const linkedNote = notes.find(
                (note) =>
                    note.title?.trim().toLowerCase() ===
                    title.toLowerCase()
            );

            // If the Star exists, make it clickable
            if (linkedNote) {
                return (
                    <button
                        key={index}
                        type="button"
                        className="internal-link-button"
                        onClick={() =>
                            openConnectedStar(linkedNote._id)
                        }
                        title={`Open ${linkedNote.title}`}
                    >
                        {title}
                    </button>
                );
            }

            // If the Star does not exist
            return (
                <span
                    key={index}
                    className="unresolved-internal-link"
                    title="This Star does not exist yet"
                >
                    {title}
                </span>
            );
        });
    };

    // CREATE NEW STAR
    const createNewNote = async () => {
        try {
            setSaveStatus("Creating Star...");

            const result = await createStar({
                title: "Untitled Star",
                content: "",
                tags: [],
                nebula: null
            });

            const newNote = result.star || result.data || result;

            setNotes((previousNotes) => [
                ...previousNotes,
                newNote
            ]);

            setActiveNoteId(newNote._id);
            setContentMode("edit");

            setSaveStatus("Star created successfully");
        } catch (err) {
            console.error("Failed to create Star:", err);

            setSaveStatus("Creation failed");

            alert("Unable to create your Star. Please try again.");
        }
    };

    // DELETE STAR
    const handleDeleteStar = async (id) => {
        const confirmDelete = window.confirm(
            "Are you sure you want to delete this Star?"
        );

        if (!confirmDelete) return;

        try {
            await deleteStar(id);

            const remainingNotes = notes.filter(
                (note) => note._id !== id
            );

            setNotes(remainingNotes);

            if (activeNoteId === id) {
                setActiveNoteId(
                    remainingNotes.length > 0
                        ? remainingNotes[0]._id
                        : null
                );
            }

            setSaveStatus("Star deleted successfully");
        } catch (err) {
            console.error("Failed to delete Star:", err);

            setSaveStatus("Delete failed");

            alert("Unable to delete this Star.");
        }
    };

    // UPDATE STAR LOCALLY
    const updateNote = (field, value) => {
        setNotes((previousNotes) =>
            previousNotes.map((note) =>
                note._id === activeNoteId
                    ? { ...note, [field]: value }
                    : note
            )
        );

        setSaveStatus("Unsaved changes");
    };

    // SAVE STAR TO MONGODB
    const saveNote = async (note) => {
        if (!note || !note._id) return;

        try {
            setSaveStatus("Saving...");

            await updateStar(note._id, {
                title: note.title,
                content: note.content,
                tags: note.tags || [],
                nebula: getNebulaId(note.nebula) || null
            });

            setSaveStatus("Saved to MongoDB");
        } catch (err) {
            console.error("Failed to update Star:", err);

            setSaveStatus("Save failed");
        }
    };

    // AUTOMATICALLY SAVE CHANGES
    useEffect(() => {
        if (loading || !activeNote) return;

        if (skipFirstSave.current) {
            skipFirstSave.current = false;
            return;
        }

        const timer = setTimeout(() => {
            saveNote(activeNote);
        }, 800);

        return () => clearTimeout(timer);
    }, [notes, activeNoteId, loading]);

    // SEARCH STARS
    const filteredNotes = notes.filter((note) =>
        (note.title || "")
            .toLowerCase()
            .includes(searchTerm.toLowerCase())
    );

    // CURRENT NEBULA
    const activeNebulaId = getNebulaId(
        activeNote?.nebula
    );

    const activeNebula = nebulae.find(
        (nebula) => nebula._id === activeNebulaId
    );

    return (
        <div className="workspace">

            {/* LEFT SIDEBAR */}
            {leftPanelOpen && (
                <aside className="workspace-sidebar">

                    <div className="sidebar-heading">
                        <span>
                            <Sparkles size={19} />
                        </span>

                        <h2>Your Universe</h2>

                        <button
                            type="button"
                            className="workspace-panel-toggle"
                            title="Close left panel"
                            onClick={() => setLeftPanelOpen(false)}
                        >
                            <PanelLeftClose size={18} />
                        </button>
                    </div>

                    <div className="workspace-search">
                        <Search size={17} />

                        <input
                            placeholder="Search your universe..."
                            value={searchTerm}
                            onChange={(e) =>
                                setSearchTerm(e.target.value)
                            }
                        />
                    </div>

                    <button
                        className="new-note-button"
                        onClick={createNewNote}
                        disabled={loading}
                    >
                        <Plus size={17} />
                        Create new star
                    </button>

                    <div className="sidebar-section">

                        <p className="section-label">EXPLORE</p>

                        <div
                            className="sidebar-item active"
                            onClick={() => navigate("/workspace")}
                        >
                            <FileText size={18} />
                            <span>All Stars</span>
                        </div>

                        <div
                            className="sidebar-item"
                            onClick={() => navigate("/nebulae")}
                        >
                            <Folder size={18} />
                            <span>Nebulae</span>
                        </div>

                        <div
                            className="sidebar-item"
                            onClick={() => navigate("/constellations")}
                        >
                            <Network size={18} />
                            <span>Constellation</span>
                        </div>

                        <div
                            className="sidebar-item"
                            onClick={() => navigate("/spaceboard")}
                        >
                            <Pencil size={18} />
                            <span>Spaceboard</span>
                        </div>

                    </div>

                    <div className="sidebar-section">

                        <p className="section-label">YOUR STARS</p>

                        {loading && (
                            <p className="empty-message">
                                Loading your Stars...
                            </p>
                        )}

                        {!loading &&
                            filteredNotes.map((note) => (
                                <div
                                    key={note._id}
                                    className={`sidebar-item ${activeNoteId === note._id
                                        ? "active"
                                        : ""
                                        }`}
                                    onClick={() => {
                                        setActiveNoteId(note._id);
                                        setContentMode("edit");
                                    }}
                                >
                                    <FileText size={17} />

                                    <span>
                                        {note.title || "Untitled Star"}
                                    </span>

                                    <button
                                        className="delete-star-button"
                                        title="Delete Star"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleDeleteStar(note._id);
                                        }}
                                    >
                                        <Trash2 size={15} />
                                    </button>
                                </div>
                            ))}

                        {!loading && filteredNotes.length === 0 && (
                            <p className="empty-message">
                                No stars found.
                            </p>
                        )}

                    </div>

                    <div className="sidebar-bottom">
                        <Settings size={18} />
                        <span>Settings</span>
                    </div>

                </aside>
            )}

            {!leftPanelOpen && (
                <button
                    type="button"
                    className="workspace-panel-reopen left-panel-reopen"
                    title="Open left panel"
                    onClick={() => setLeftPanelOpen(true)}
                >
                    <PanelLeftClose size={18} />
                </button>
            )}

            {/* CENTER EDITOR */}
            <main className="workspace-editor">

                <div className="editor-topbar">

                    <div>
                        <span className="breadcrumb">
                            Your Universe
                        </span>

                        <span className="breadcrumb-divider">
                            {" / "}
                        </span>

                        <span className="breadcrumb-current">
                            All Stars
                        </span>
                    </div>

                    <span className="save-status">
                        ● {saveStatus}
                    </span>

                </div>

                {error ? (

                    <div className="editor-content">
                        <h2>Connection Error</h2>
                        <p>{error}</p>
                    </div>

                ) : loading ? (

                    <div className="editor-content">
                        <h2>Exploring your universe...</h2>
                    </div>

                ) : activeNote ? (

                    <div className="editor-content">

                        <div className="editor-icon">
                            <Sparkles size={24} />
                        </div>

                        <input
                            className="note-title"
                            value={activeNote.title}
                            onChange={(e) =>
                                updateNote("title", e.target.value)
                            }
                            placeholder="Give your star a name..."
                        />

                        <div className="note-information">

                            <span>
                                <FileText size={14} />
                                Star
                            </span>

                            <span>
                                Created{" "}
                                {activeNote.createdAt
                                    ? new Date(
                                        activeNote.createdAt
                                    ).toLocaleDateString()
                                    : "Just now"}
                            </span>

                        </div>

                        <div className="editor-divider"></div>

                        {/* EDIT / PREVIEW BUTTONS */}
                        <div className="note-mode-buttons">

                            <button
                                type="button"
                                className={`note-mode-button ${contentMode === "edit"
                                    ? "selected"
                                    : ""
                                    }`}
                                onClick={() =>
                                    setContentMode("edit")
                                }
                            >
                                <Pencil size={15} />
                                Edit
                            </button>

                            <button
                                type="button"
                                className={`note-mode-button ${contentMode === "preview"
                                    ? "selected"
                                    : ""
                                    }`}
                                onClick={() =>
                                    setContentMode("preview")
                                }
                            >
                                <Eye size={15} />
                                Preview Links
                            </button>

                        </div>

                        {/* EDIT MODE */}
                        {contentMode === "edit" ? (

                            <textarea
                                className="note-content"
                                value={activeNote.content || ""}
                                onChange={(e) =>
                                    updateNote(
                                        "content",
                                        e.target.value
                                    )
                                }
                                placeholder={
                                    "Let your ideas flow into the universe...\n\nTo link another Star, type [[Star Title]]."
                                }
                            />

                        ) : (

                            /* PREVIEW MODE */
                            <div className="note-content note-preview">

                                {activeNote.content
                                    ? renderLinkedContent(
                                        activeNote.content
                                    )
                                    : "This Star is empty. Switch to Edit to write something."}

                            </div>

                        )}

                    </div>

                ) : (

                    <div className="editor-content">
                        <h2>Your universe is waiting.</h2>

                        <p>
                            Create a new Star to begin capturing
                            your ideas.
                        </p>
                    </div>

                )}

            </main>

            {/* RIGHT SIDEBAR */}
            {rightPanelOpen && (
                <aside className="workspace-rightbar">

                    <div className="rightbar-heading">
                        <h3>Connections</h3>

                        <button
                            type="button"
                            className="workspace-panel-toggle"
                            title="Close right panel"
                            onClick={() => setRightPanelOpen(false)}
                        >
                            <PanelRightClose size={18} />
                        </button>
                    </div>


                    {/* BACKLINKS */}
                    <div className="right-panel-section">

                        <div className="right-panel-title">
                            <Link size={16} />
                            <span>Backlinks</span>
                        </div>

                        {backlinks.length > 0 ? (
                            <div className="connection-list">

                                {backlinks.map((note) => (
                                    <div
                                        key={note._id}
                                        className="connection-item"
                                        onClick={() =>
                                            openConnectedStar(note._id)
                                        }
                                        role="button"
                                        tabIndex={0}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                                openConnectedStar(
                                                    note._id
                                                );
                                            }
                                        }}
                                    >
                                        <FileText size={15} />
                                        <span>{note.title}</span>
                                    </div>
                                ))}

                            </div>
                        ) : (
                            <p className="empty-message">
                                No notes are linked to this Star yet.
                            </p>
                        )}

                    </div>

                    {/* LINKED STARS */}
                    <div className="right-panel-section">

                        <div className="right-panel-title">
                            <Network size={16} />
                            <span>Linked Stars</span>
                        </div>

                        {linkedStars.length > 0 ? (
                            <div className="connection-list">

                                {linkedStars.map((note) => (
                                    <div
                                        key={note._id}
                                        className="connection-item"
                                        onClick={() =>
                                            openConnectedStar(note._id)
                                        }
                                        role="button"
                                        tabIndex={0}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                                openConnectedStar(
                                                    note._id
                                                );
                                            }
                                        }}
                                    >
                                        <FileText size={15} />
                                        <span>{note.title}</span>
                                    </div>
                                ))}

                            </div>
                        ) : (
                            <p className="empty-message">
                                No Stars connected yet.
                            </p>
                        )}

                    </div>

                    {/* NEBULA ASSIGNMENT */}
                    <div className="right-panel-section">

                        <div className="right-panel-title">
                            <Folder size={16} />
                            <span>Nebula</span>
                        </div>

                        {activeNote ? (
                            <>
                                <select
                                    className="nebula-select"
                                    value={activeNebulaId}
                                    onChange={(e) =>
                                        updateNote(
                                            "nebula",
                                            e.target.value || null
                                        )
                                    }
                                >
                                    <option value="">
                                        No Nebula
                                    </option>

                                    {nebulae.map((nebula) => (
                                        <option
                                            key={nebula._id}
                                            value={nebula._id}
                                        >
                                            {nebula.name}
                                        </option>
                                    ))}
                                </select>

                                {activeNebula && (
                                    <div className="assigned-nebula">

                                        <span
                                            className="nebula-color-dot"
                                            style={{
                                                backgroundColor:
                                                    activeNebula.color
                                            }}
                                        />

                                        <span>
                                            Part of {activeNebula.name}
                                        </span>

                                    </div>
                                )}
                            </>
                        ) : (
                            <p className="empty-message">
                                Select or create a Star first.
                            </p>
                        )}

                        {!loading && nebulae.length === 0 && (
                            <p className="empty-message">
                                Create a Nebula to organize your Stars.
                            </p>
                        )}

                    </div>

                    {/* PROPERTIES */}
                    <div className="right-panel-section">

                        <div className="right-panel-title">
                            <Star size={16} />
                            <span>Properties</span>
                        </div>

                        <div className="property-row">
                            <span>Type</span>
                            <span>Star</span>
                        </div>

                        <div className="property-row">
                            <span>Status</span>
                            <span>Draft</span>
                        </div>

                    </div>

                </aside>
            )}

            {!rightPanelOpen && (
                <button
                    type="button"
                    className="workspace-panel-reopen right-panel-reopen"
                    title="Open right panel"
                    onClick={() => setRightPanelOpen(true)}
                >
                    <PanelRightClose size={18} />
                </button>
            )}

        </div>
    );
}

export default Workspace;

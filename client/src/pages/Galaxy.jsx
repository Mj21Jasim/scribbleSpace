import { useEffect, useMemo, useRef, useState } from "react";
import {
    Network,
    Sparkles,
    FileText,
    ZoomIn,
    ZoomOut,
    Maximize2,
    CircleHelp
} from "lucide-react";

import { getStars } from "../services/starService";
import "./Galaxy.css";

function Galaxy() {
    const canvasRef = useRef(null);
    const graphRef = useRef({ nodes: [], links: [] });
    const viewRef = useRef({ x: 0, y: 0, scale: 1 });
    const selectedIdRef = useRef(null);

    const lastClickRef = useRef({
        id: null,
        time: 0
    });

    const [stars, setStars] = useState([]);
    const [selectedStar, setSelectedStar] = useState(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [zoom, setZoom] = useState(100);

    useEffect(() => {
        const loadStars = async () => {
            try {
                setLoading(true);
                setError("");
                const data = await getStars();
                setStars(Array.isArray(data) ? data : []);
            } catch (err) {
                console.error("Failed to load Galaxy:", err);
                setError("Unable to explore your Galaxy. Please check your server.");
            } finally {
                setLoading(false);
            }
        };

        loadStars();
    }, []);

    // Build links from note text such as [[Project Planning]].
    const graphData = useMemo(() => {
        const nodes = stars.map((star, index) => ({
            ...star,
            x: Math.cos(index * 2.4) * (70 + index * 13),
            y: Math.sin(index * 2.4) * (70 + index * 13),
            vx: 0,
            vy: 0,
            degree: 0
        }));

        const titleMap = new Map();
        nodes.forEach((node) => {
            const key = (node.title || "").trim().toLowerCase();
            if (key && !titleMap.has(key)) titleMap.set(key, node);
        });

        const links = [];
        const seen = new Set();

        nodes.forEach((node) => {
            const content = node.content || "";
            const matches = content.matchAll(/\[\[([^\]]+)\]\]/g);

            for (const match of matches) {
                const targetTitle = match[1].trim().toLowerCase();
                const target = titleMap.get(targetTitle);

                if (!target || target._id === node._id) continue;

                const pair = [node._id, target._id].sort().join("::");
                if (seen.has(pair)) continue;

                seen.add(pair);
                links.push({ source: node, target });
                node.degree += 1;
                target.degree += 1;
            }
        });

        return { nodes, links };
    }, [stars]);

    useEffect(() => {
        graphRef.current = graphData;
    }, [graphData]);

    useEffect(() => {
        selectedIdRef.current = selectedStar?._id || null;
    }, [selectedStar]);

    // Draw and animate the force-directed graph.
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || loading || error || stars.length === 0) return undefined;

        const ctx = canvas.getContext("2d");
        let width = 0;
        let height = 0;
        let frameId;
        let hoverNode = null;
        let dragNode = null;
        let panStart = null;
        let pointerMoved = false;

        const resize = () => {
            const rect = canvas.getBoundingClientRect();
            const dpr = window.devicePixelRatio || 1;
            width = rect.width;
            height = rect.height;
            canvas.width = Math.max(1, Math.floor(width * dpr));
            canvas.height = Math.max(1, Math.floor(height * dpr));
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };

        resize();
        const observer = new ResizeObserver(resize);
        observer.observe(canvas);

        const view = viewRef.current;
        const nodes = graphRef.current.nodes;
        const links = graphRef.current.links;

        const nodeRadius = (node) => 5 + Math.min(node.degree, 7) * 1.15;
        const screenToWorld = (x, y) => ({
            x: (x - width / 2 - view.x) / view.scale,
            y: (y - height / 2 - view.y) / view.scale
        });

        const findNode = (x, y) => {
            const point = screenToWorld(x, y);
            for (let i = nodes.length - 1; i >= 0; i -= 1) {
                const node = nodes[i];
                if (Math.hypot(node.x - point.x, node.y - point.y) < nodeRadius(node) + 9) {
                    return node;
                }
            }
            return null;
        };

        const getPointer = (event) => {
            const rect = canvas.getBoundingClientRect();
            return { x: event.clientX - rect.left, y: event.clientY - rect.top };
        };

        const onPointerDown = (event) => {
            const point = getPointer(event);
            pointerMoved = false;
            const node = findNode(point.x, point.y);

            if (node) {
                dragNode = node;
            } else {
                panStart = { x: point.x, y: point.y };
            }
            canvas.setPointerCapture(event.pointerId);
        };

        const onPointerMove = (event) => {
            const point = getPointer(event);

            if (dragNode) {
                const world = screenToWorld(point.x, point.y);
                dragNode.x = world.x;
                dragNode.y = world.y;
                dragNode.vx = 0;
                dragNode.vy = 0;
                pointerMoved = true;
            } else if (panStart) {
                view.x += point.x - panStart.x;
                view.y += point.y - panStart.y;
                panStart = point;
                pointerMoved = true;
            } else {
                hoverNode = findNode(point.x, point.y);
                canvas.style.cursor = hoverNode ? "pointer" : "grab";
            }
        };

        const onPointerUp = () => {
            if (dragNode && !pointerMoved) {
                const now = Date.now();

                const isDoubleClick =
                    lastClickRef.current.id === dragNode._id &&
                    now - lastClickRef.current.time < 350;

                if (isDoubleClick) {
                    // Open the double-clicked Star in Workspace
                    localStorage.setItem(
                        "scribbleSpaceActiveNote",
                        dragNode._id
                    );

                    lastClickRef.current = {
                        id: null,
                        time: 0
                    };

                    window.location.href = "/workspace";
                } else {
                    // Single-click: select and highlight the Star
                    setSelectedStar(dragNode);

                    lastClickRef.current = {
                        id: dragNode._id,
                        time: now
                    };
                }
            }

            dragNode = null;
            panStart = null;
        };

        const onWheel = (event) => {
            event.preventDefault();
            const oldScale = view.scale;
            const nextScale = Math.max(0.25, Math.min(3.2, oldScale * (event.deltaY < 0 ? 1.12 : 0.89)));
            const point = getPointer(event);
            const worldBefore = screenToWorld(point.x, point.y);
            view.scale = nextScale;
            view.x = point.x - width / 2 - worldBefore.x * nextScale;
            view.y = point.y - height / 2 - worldBefore.y * nextScale;
            setZoom(Math.round(nextScale * 100));
        };

        canvas.addEventListener("pointerdown", onPointerDown);
        canvas.addEventListener("pointermove", onPointerMove);
        canvas.addEventListener("pointerup", onPointerUp);
        canvas.addEventListener("pointercancel", onPointerUp);
        canvas.addEventListener("wheel", onWheel, { passive: false });

        const draw = (time) => {
            ctx.clearRect(0, 0, width, height);

            // A quiet field of distant stars.
            for (let i = 0; i < 95; i += 1) {
                const x = (i * 127.7) % width;
                const y = (i * 71.3) % height;
                const alpha = 0.12 + (Math.sin(time / 900 + i) + 1) * 0.12;
                ctx.fillStyle = `rgba(190, 190, 255, ${alpha})`;
                ctx.beginPath();
                ctx.arc(x, y, i % 5 === 0 ? 1.25 : 0.7, 0, Math.PI * 2);
                ctx.fill();
            }

            // Force simulation: connected notes attract; all notes repel.
            for (let i = 0; i < nodes.length; i += 1) {
                for (let j = i + 1; j < nodes.length; j += 1) {
                    const a = nodes[i];
                    const b = nodes[j];
                    const dx = b.x - a.x;
                    const dy = b.y - a.y;
                    const distanceSq = dx * dx + dy * dy + 30;
                    const distance = Math.sqrt(distanceSq);
                    const force = 1500 / distanceSq;
                    a.vx -= (dx / distance) * force;
                    a.vy -= (dy / distance) * force;
                    b.vx += (dx / distance) * force;
                    b.vy += (dy / distance) * force;
                }
            }

            links.forEach(({ source, target }) => {
                const dx = target.x - source.x;
                const dy = target.y - source.y;
                const distance = Math.hypot(dx, dy) || 1;
                const force = (distance - 125) * 0.006;
                source.vx += (dx / distance) * force;
                source.vy += (dy / distance) * force;
                target.vx -= (dx / distance) * force;
                target.vy -= (dy / distance) * force;
            });

            nodes.forEach((node) => {
                if (node === dragNode) return;
                node.vx = (node.vx - node.x * 0.0008) * 0.86;
                node.vy = (node.vy - node.y * 0.0008) * 0.86;
                node.x += node.vx;
                node.y += node.vy;
            });

            const selected = nodes.find((node) => node._id === selectedIdRef.current) || null;
            const focus = hoverNode || selected;
            const nearby = new Set();
            if (focus) {
                nearby.add(focus);
                links.forEach(({ source, target }) => {
                    if (source === focus) nearby.add(target);
                    if (target === focus) nearby.add(source);
                });
            }

            ctx.save();
            ctx.translate(width / 2 + view.x, height / 2 + view.y);
            ctx.scale(view.scale, view.scale);

            links.forEach(({ source, target }) => {
                const highlighted = focus && (source === focus || target === focus);
                ctx.beginPath();
                ctx.moveTo(source.x, source.y);
                ctx.lineTo(target.x, target.y);
                ctx.strokeStyle = highlighted
                    ? "rgba(255, 207, 130, 0.88)"
                    : "rgba(157, 151, 235, 0.32)";
                ctx.lineWidth = highlighted ? 1.8 : 1;
                ctx.stroke();
            });

            nodes.forEach((node) => {
                const radius = nodeRadius(node);
                const isSelected = selected && selected._id === node._id;
                const dimmed = focus && !nearby.has(node);

                const glow = ctx.createRadialGradient(node.x, node.y, 0, node.x, node.y, radius * 4.5);
                glow.addColorStop(0, dimmed ? "rgba(167,139,250,0.18)" : "rgba(167,139,250,0.8)");
                glow.addColorStop(0.35, "rgba(124,108,255,0.16)");
                glow.addColorStop(1, "rgba(124,108,255,0)");
                ctx.fillStyle = glow;
                ctx.beginPath();
                ctx.arc(node.x, node.y, radius * 4.5, 0, Math.PI * 2);
                ctx.fill();

                ctx.beginPath();
                ctx.arc(node.x, node.y, isSelected ? radius + 2 : radius, 0, Math.PI * 2);
                ctx.fillStyle = isSelected ? "#ffd28a" : (node.degree > 0 ? "#b7a7ff" : "#d6d8f5");
                ctx.globalAlpha = dimmed ? 0.35 : 1;
                ctx.fill();
                ctx.globalAlpha = 1;

                ctx.font = `${12 / view.scale}px system-ui, sans-serif`;
                ctx.textAlign = "center";
                ctx.fillStyle = dimmed ? "rgba(220,220,245,0.3)" : "#e8e4ff";
                const title = node.title || "Untitled Star";
                ctx.fillText(title.length > 26 ? `${title.slice(0, 25)}…` : title, node.x, node.y + radius + 17);
            });

            ctx.restore();
            frameId = requestAnimationFrame(draw);
        };

        frameId = requestAnimationFrame(draw);

        return () => {
            cancelAnimationFrame(frameId);
            observer.disconnect();
            canvas.removeEventListener("pointerdown", onPointerDown);
            canvas.removeEventListener("pointermove", onPointerMove);
            canvas.removeEventListener("pointerup", onPointerUp);
            canvas.removeEventListener("pointercancel", onPointerUp);
            canvas.removeEventListener("wheel", onWheel);
        };
    }, [stars, loading, error]);

    const handleCosmicSearch = (event) => {
        const query = event.target.value;

        setSearchQuery(query);

        if (!query.trim()) {
            setSelectedStar(null);
            return;
        }

        const matchedStar = stars.find((star) =>
            (star.title || "")
                .toLowerCase()
                .includes(query.trim().toLowerCase())
        );

        if (matchedStar) {
            setSelectedStar(matchedStar);

            const graphNode = graphRef.current.nodes.find(
                (node) => node._id === matchedStar._id
            );

            if (graphNode) {
                const view = viewRef.current;

                view.x = -graphNode.x * view.scale;
                view.y = -graphNode.y * view.scale;
            }
        }
    };


    const connectedStars = useMemo(() => {
        if (!selectedStar) return [];
        const title = (selectedStar.title || "").trim().toLowerCase();
        const outgoingTitles = Array.from(
            (selectedStar.content || "").matchAll(/\[\[([^\]]+)\]\]/g),
            (match) => match[1].trim().toLowerCase()
        );

        return stars.filter((star) => {
            if (star._id === selectedStar._id) return false;
            const otherTitle = (star.title || "").trim().toLowerCase();
            const otherLinks = Array.from(
                (star.content || "").matchAll(/\[\[([^\]]+)\]\]/g),
                (match) => match[1].trim().toLowerCase()
            );
            return outgoingTitles.includes(otherTitle) || otherLinks.includes(title);
        });
    }, [selectedStar, stars]);

    const changeZoom = (factor) => {
        const view = viewRef.current;
        view.scale = Math.max(0.25, Math.min(3.2, view.scale * factor));
        setZoom(Math.round(view.scale * 100));
    };

    const resetView = () => {
        viewRef.current = { x: 0, y: 0, scale: 1 };
        setZoom(100);
    };

    const openStarInWorkspace = () => {
        if (!selectedStar) return;
        localStorage.setItem("scribbleSpaceActiveNote", selectedStar._id);
        window.location.href = "/workspace";
    };

    return (
        <div className="galaxy-page">
            <div className="galaxy-header">
                <div className="galaxy-heading-icon"><Network size={23} /></div>
                <div>
                    <h1>Galaxy</h1>
                    <p>Explore how your ideas connect across the universe.</p>
                </div>
            </div>

            <div className="galaxy-stats">
                <div className="galaxy-stat-card">
                    <Sparkles size={18} />
                    <div><span>Total Stars</span><strong>{stars.length}</strong></div>
                </div>
                <div className="galaxy-stat-card">
                    <Network size={18} />
                    <div><span>Connections</span><strong>{graphData.links.length}</strong></div>
                </div>
                <div className="galaxy-stat-card">
                    <FileText size={18} />
                    <div><span>Unlinked Stars</span><strong>{Math.max(0, stars.length - new Set(graphData.links.flatMap((link) => [link.source._id, link.target._id])).size)}</strong></div>
                </div>
            </div>

            <section className="galaxy-graph-container">
                <div className="cosmic-search">
                    <div className="cosmic-search-input">
                        <Sparkles size={18} />

                        <input
                            type="text"
                            placeholder="Search your universe..."
                            value={searchQuery}
                            onChange={handleCosmicSearch}
                        />

                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearchQuery("");
                                    setSelectedStar(null);
                                }}
                            >
                                Clear
                            </button>
                        )}
                    </div>
                </div>

                <div className="galaxy-graph-topbar">
                    <div><span className="galaxy-live-dot" /> Your Knowledge Universe</div>
                    <div className="galaxy-toolbar">
                        <span className="galaxy-graph-label">{stars.length} Stars · {graphData.links.length} Links</span>
                        <button type="button" onClick={() => changeZoom(1.15)} aria-label="Zoom in"><ZoomIn size={16} /></button>
                        <button type="button" onClick={() => changeZoom(0.87)} aria-label="Zoom out"><ZoomOut size={16} /></button>
                        <button type="button" onClick={resetView} aria-label="Reset graph view"><Maximize2 size={16} /></button>
                        <span className="galaxy-zoom-label">{zoom}%</span>
                    </div>
                </div>

                {loading ? (
                    <div className="galaxy-message"><Sparkles size={26} /><h2>Discovering your Galaxy...</h2></div>
                ) : error ? (
                    <div className="galaxy-message"><h2>Connection Error</h2><p>{error}</p></div>
                ) : stars.length === 0 ? (
                    <div className="galaxy-message"><Sparkles size={30} /><h2>Your Galaxy is waiting</h2><p>Create your first Star in Workspace to begin exploring.</p></div>
                ) : (
                    <div className="galaxy-canvas-wrap">
                        <canvas
                            ref={canvasRef}
                            className="galaxy-canvas"
                            aria-label="Interactive graph of Stars and their links"
                        />
                        <div className="galaxy-hint"><CircleHelp size={14} /> Drag empty space to move · Drag Stars to rearrange · Scroll to zoom · Click a Star</div>
                    </div>
                )}
            </section>

            {selectedStar && (
                <aside className="galaxy-selected-card">
                    <div className="selected-star-icon"><FileText size={20} /></div>
                    <div className="selected-star-details">
                        <span>Selected Star</span>
                        <h3>{selectedStar.title || "Untitled Star"}</h3>
                        <p>{selectedStar.content ? selectedStar.content.slice(0, 180) : "This Star has no content yet."}</p>
                        <div className="galaxy-connected-list">
                            <strong>Connected Stars ({connectedStars.length})</strong>
                            {connectedStars.length ? connectedStars.map((star) => (
                                <button key={star._id} type="button" onClick={() => setSelectedStar(star)}>
                                    ✦ {star.title || "Untitled Star"}
                                </button>
                            )) : <span>No linked Stars yet. Add [[Star Title]] inside a note to connect it.</span>}
                        </div>
                        <button className="galaxy-open-workspace" type="button" onClick={openStarInWorkspace}>Open in Workspace</button>
                    </div>
                    <button className="close-selected-star" onClick={() => setSelectedStar(null)} aria-label="Close selected Star">×</button>
                </aside>
            )}
        </div>
    );
}

export default Galaxy;

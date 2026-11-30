import { useCallback, useEffect, useRef, useState } from "react";
import {
    getSpaceboards,
    createSpaceboard,
    updateSpaceboard,
    deleteSpaceboard
} from "../services/spaceboardService";
import {
    MousePointer2, Pencil, Eraser, Type, Square, Circle, ArrowUpRight,
    ZoomIn, ZoomOut, Maximize2, Save, Download, Undo2, Redo2, Group, Ungroup,
    Copy, Clipboard, Trash2, Bold, Highlighter, Minus, Plus, Layers, Eye, EyeOff, Lock, Unlock,
    FilePlus, Presentation, Focus, AlignLeft, AlignCenter, AlignRight,
    Scan, Crosshair, FileImage, FileText, ArrowDown, ArrowUp, X, Link2, StickyNote
} from "lucide-react";
import "./Spaceboard.css";

const USER_ID = localStorage.getItem("scribbleSpaceUserId");

const getStorageKey = () => {
    const userId = localStorage.getItem("scribbleSpaceUserId");

    return userId
        ? `scribbleSpaceSpaceboard_${userId}`
        : null;
};

const DEFAULT_LAYER = "layer-default";
let nextId = 1;
const makeId = () => `sb-${Date.now()}-${nextId++}`;

// Convert MongoDB Spaceboard documents into frontend board objects
const mapCloudBoard = (board) => ({
    id: board.clientId || board._id,
    mongoId: board._id,
    name: board.name || "My Spaceboard",
    items: Array.isArray(board.items) ? board.items : []
});

// Prepare frontend board data for cloud storage
const getCloudBoardData = (board, layers, activeLayerId) => ({
    clientId: board.id,
    name: board.name,
    items: board.items || [],
    layers,
    activeLayerId
});

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

function Spaceboard() {
    const STORAGE_KEY = getStorageKey();
    const [activeTool, setActiveTool] = useState("select");
    const [zoom, setZoom] = useState(100);
    const [textEditor, setTextEditor] = useState(null);
    const [selectedIds, setSelectedIds] = useState([]);
    const [color, setColor] = useState("#c4b5fd");
    const [brush, setBrush] = useState("pencil");
    const [brushSize, setBrushSize] = useState(3);
    const [opacity, setOpacity] = useState(100);
    const [fillEnabled, setFillEnabled] = useState(false);
    const [fillColor, setFillColor] = useState("#7c3aed");
    const [textSize, setTextSize] = useState(24);
    const [textBold, setTextBold] = useState(false);
    const [historyVersion, setHistoryVersion] = useState(0);
    const [layers, setLayers] = useState([{ id: DEFAULT_LAYER, name: "Layer 1", visible: true, locked: false }]);
    const [activeLayerId, setActiveLayerId] = useState(DEFAULT_LAYER);
    const [showLayers, setShowLayers] = useState(false);
    const [showMinimap, setShowMinimap] = useState(true);
    const [focusMode, setFocusMode] = useState(false);
    const [presentationMode, setPresentationMode] = useState(false);
    const [laserPoint, setLaserPoint] = useState(null);
    const [boards, setBoards] = useState([{ id: "board-main", name: "My Spaceboard", items: [] }]);
    const [activeBoardId, setActiveBoardId] = useState("board-main");
    const [canUndo, setCanUndo] = useState(false);
    const [canRedo, setCanRedo] = useState(false);
    const [showMoreMenu, setShowMoreMenu] = useState(false);
    const spacePanRef = useRef(false);

    const viewportRef = useRef(null);
    const canvasRef = useRef(null);
    const strokesRef = useRef([]);
    const isCloudReadyRef = useRef(false);
    const cloudSaveTimerRef = useRef(null);
    const currentStrokeRef = useRef(null);
    const isDrawingRef = useRef(false);
    const isPanningRef = useRef(false);
    const isMovingRef = useRef(false);
    const isResizingRef = useRef(false);
    const moveLastPositionRef = useRef(null);
    const resizeStartRef = useRef(null);
    const clipboardRef = useRef([]);
    const undoStackRef = useRef([]);
    const redoStackRef = useRef([]);
    const selectedIdsRef = useRef([]);
    const viewRef = useRef({ x: 0, y: 0, scale: 1 });
    const panStartRef = useRef({ x: 0, y: 0, viewX: 0, viewY: 0 });
    const laserTimerRef = useRef(null);
    const connectorDraftRef = useRef(null);

    selectedIdsRef.current = selectedIds;

    const tools = [
        { id: "select", label: "Select", icon: MousePointer2 },
        { id: "draw", label: "Draw", icon: Pencil },
        { id: "eraser", label: "Eraser", icon: Eraser },
        { id: "text", label: "Text", icon: Type },
        { id: "roundedRectangle", label: "RoundedRectangle", icon: Square },
        { id: "circle", label: "Circle", icon: Circle },
        { id: "arrow", label: "Arrow", icon: ArrowUpRight },
        { id: "connector", label: "Connector", icon: Link2 },
        { id: "stickyNote", label: "Sticky Note", icon: StickyNote }
    ];

    const getConnectorPoints = (connector) => {
        const from = strokesRef.current.find(item => item.id === connector.fromId);
        const to = strokesRef.current.find(item => item.id === connector.toId);

        if (!from || !to || !from.start || !from.end || !to.start || !to.end) {
            return null;
        }

        const getShapeCenter = (shape) => ({
            x: (shape.start.x + shape.end.x) / 2,
            y: (shape.start.y + shape.end.y) / 2
        });

        const getBoundaryPoint = (shape, target) => {
            const center = getShapeCenter(shape);
            const dx = target.x - center.x;
            const dy = target.y - center.y;

            if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) {
                return center;
            }

            const halfWidth = Math.abs(shape.end.x - shape.start.x) / 2;
            const halfHeight = Math.abs(shape.end.y - shape.start.y) / 2;

            if (shape.type === "circle") {
                const denominator = Math.sqrt(
                    (dx * dx) / Math.max(halfWidth * halfWidth, 1) +
                    (dy * dy) / Math.max(halfHeight * halfHeight, 1)
                );

                const scale = denominator ? 1 / denominator : 0;

                return {
                    x: center.x + dx * scale,
                    y: center.y + dy * scale
                };
            }

            const scale = Math.min(
                halfWidth / Math.max(Math.abs(dx), 0.001),
                halfHeight / Math.max(Math.abs(dy), 0.001)
            );

            return {
                x: center.x + dx * scale,
                y: center.y + dy * scale
            };
        };

        const fromCenter = getShapeCenter(from);
        const toCenter = getShapeCenter(to);

        return {
            start: getBoundaryPoint(from, toCenter),
            end: getBoundaryPoint(to, fromCenter)
        };
    };

    const pushHistory = useCallback(() => {
        undoStackRef.current.push(clone(strokesRef.current));
        if (undoStackRef.current.length > 80) undoStackRef.current.shift();
        redoStackRef.current = [];
        setCanUndo(undoStackRef.current.length > 0);
        setCanRedo(false);
        setHistoryVersion(v => v + 1);
    }, []);

    const saveBoard = useCallback(() => {
        try {
            const nextBoards = boards.map(board =>
                board.id === activeBoardId
                    ? {
                        ...board,
                        items: clone(strokesRef.current)
                    }
                    : board
            );

            // Update React state
            setBoards(nextBoards);

            // Save locally first, so canvas data is always recoverable
            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify({
                    version: 2,
                    activeBoardId,
                    boards: nextBoards,
                    layers,
                    activeLayerId
                })
            );

            // Don't send cloud requests before initial loading finishes
            if (!isCloudReadyRef.current) {
                return;
            }

            // Cancel any pending cloud save
            if (cloudSaveTimerRef.current) {
                clearTimeout(cloudSaveTimerRef.current);
            }

            // Debounce cloud saving
            cloudSaveTimerRef.current = setTimeout(async () => {
                try {
                    const activeBoard = nextBoards.find(
                        board => board.id === activeBoardId
                    );

                    if (!activeBoard) return;

                    const cloudData = getCloudBoardData(
                        activeBoard,
                        layers,
                        activeLayerId
                    );

                    let savedDocument;

                    if (activeBoard.mongoId) {
                        // Update existing MongoDB document
                        savedDocument = await updateSpaceboard(
                            activeBoard.mongoId,
                            cloudData
                        );
                    } else {
                        // Create board if it doesn't exist in MongoDB
                        savedDocument = await createSpaceboard(cloudData);
                    }

                    // Keep MongoDB document ID in frontend state
                    const updatedBoards = nextBoards.map(board =>
                        board.id === activeBoardId
                            ? {
                                ...board,
                                mongoId: savedDocument._id
                            }
                            : board
                    );

                    setBoards(updatedBoards);

                    // Refresh local recovery data
                    localStorage.setItem(
                        STORAGE_KEY,
                        JSON.stringify({
                            version: 2,
                            activeBoardId,
                            boards: updatedBoards,
                            layers,
                            activeLayerId
                        })
                    );

                    console.log("☁️ Spaceboard saved to cloud!");
                } catch (error) {
                    console.error(
                        "Unable to save Spaceboard to cloud:",
                        error
                    );
                }
            }, 700);

        } catch (error) {
            console.error("Unable to save Spaceboard:", error);
        }
    }, [boards, activeBoardId, layers, activeLayerId]);

    const getBounds = useCallback((item) => {
        if (!item) return null;
        if (item.type === "connector") {
            const points = getConnectorPoints(item);
            if (!points) return null;

            const pad = Math.max(5, (item.width || 2) / 2);

            return {
                x: Math.min(points.start.x, points.end.x) - pad,
                y: Math.min(points.start.y, points.end.y) - pad,
                width: Math.abs(points.end.x - points.start.x) + pad * 2,
                height: Math.abs(points.end.y - points.start.y) + pad * 2
            };
        }

        if (item.type === "stickyNote") {
            return {
                x: item.x,
                y: item.y,
                width: item.width || 200,
                height: item.height || 150
            };
        }


        if (item.type === "text") {
            const ctx = canvasRef.current?.getContext("2d");
            const size = item.fontSize || 24;
            if (ctx) ctx.font = `${item.bold ? "bold " : ""}${size}px Arial, sans-serif`;
            const lines = (item.text || "").split("\n");
            const width = Math.max(12, ...lines.map(line =>
                ctx ? ctx.measureText(line).width : line.length * size * 0.6
            ));
            return { x: item.x, y: item.y, width, height: Math.max(size, lines.length * size * 1.35) };
        }
        let points = item.points || [];
        let a = item.start;
        let b = item.end;
        if (points.length) {
            const xs = points.map(p => p.x);
            const ys = points.map(p => p.y);
            a = { x: Math.min(...xs), y: Math.min(...ys) };
            b = { x: Math.max(...xs), y: Math.max(...ys) };
        }
        if (!a || !b) return null;
        const pad = Math.max(3, (item.width || 1) / 2);
        return {
            x: Math.min(a.x, b.x) - pad,
            y: Math.min(a.y, b.y) - pad,
            width: Math.abs(b.x - a.x) + pad * 2,
            height: Math.abs(b.y - a.y) + pad * 2
        };
    }, []);


    const isLayerVisible = (layerId) => {
        const layer = layers.find(item => item.id === (layerId || DEFAULT_LAYER));
        return !layer || layer.visible !== false;
    };
    const isLayerLocked = (layerId) => {
        const layer = layers.find(item => item.id === (layerId || DEFAULT_LAYER));
        return !!layer?.locked;
    };

    const exportPng = useCallback(() => {
        const items = strokesRef.current.filter(item => isLayerVisible(item.layerId));
        const boundsList = items.map(getBounds).filter(Boolean);
        const padding = 40;
        let left = 0;
        let top = 0;
        let width = 1200;
        let height = 800;

        if (boundsList.length) {
            left = Math.min(...boundsList.map(b => b.x)) - padding;
            top = Math.min(...boundsList.map(b => b.y)) - padding;
            width = Math.max(1, Math.ceil(Math.max(...boundsList.map(b => b.x + b.width)) - left + padding));
            height = Math.max(1, Math.ceil(Math.max(...boundsList.map(b => b.y + b.height)) - top + padding));
        }

        // Keep exports within browser canvas limits while preserving proportions.
        const maxDimension = 8192;
        const scale = Math.min(1, maxDimension / width, maxDimension / height);
        const exportCanvas = document.createElement("canvas");
        exportCanvas.width = Math.max(1, Math.ceil(width * scale));
        exportCanvas.height = Math.max(1, Math.ceil(height * scale));
        const ctx = exportCanvas.getContext("2d");
        if (!ctx) return;

        ctx.fillStyle = "#000000";
        ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
        ctx.scale(scale, scale);
        ctx.translate(-left, -top);
        items.forEach(item => drawItem(ctx, item));

        exportCanvas.toBlob(blob => {
            if (!blob) {
                console.error("Spaceboard PNG export failed.");
                return;
            }
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `scribbleSpace-spaceboard-${new Date().toISOString().slice(0, 10)}.png`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
        }, "image/png");
    }, [getBounds, layers]);

    const getSelectionBounds = useCallback((ids = selectedIdsRef.current) => {
        const items = strokesRef.current.filter(item => ids.includes(item.id));
        const bounds = items.map(getBounds).filter(Boolean);
        if (!bounds.length) return null;
        const left = Math.min(...bounds.map(b => b.x));
        const top = Math.min(...bounds.map(b => b.y));
        const right = Math.max(...bounds.map(b => b.x + b.width));
        const bottom = Math.max(...bounds.map(b => b.y + b.height));
        return { x: left, y: top, width: right - left, height: bottom - top };
    }, [getBounds]);

    const findItemAt = useCallback((pos) => {
        const tolerance = 10 / viewRef.current.scale;

        // Check items from top to bottom
        for (let i = strokesRef.current.length - 1; i >= 0; i--) {
            const item = strokesRef.current[i];

            if (!isLayerVisible(item.layerId)) continue;

            // Accurate connector line hit detection
            if (item.type === "connector") {
                const points = getConnectorPoints(item);
                if (!points) continue;

                const ax = points.start.x;
                const ay = points.start.y;
                const bx = points.end.x;
                const by = points.end.y;

                const dx = bx - ax;
                const dy = by - ay;

                const lengthSquared = dx * dx + dy * dy;

                const t = lengthSquared
                    ? Math.max(0, Math.min(
                        1,
                        ((pos.x - ax) * dx + (pos.y - ay) * dy) /
                        lengthSquared
                    ))
                    : 0;

                const closestX = ax + t * dx;
                const closestY = ay + t * dy;

                const distance = Math.hypot(
                    pos.x - closestX,
                    pos.y - closestY
                );

                if (distance <= tolerance + (item.width || 2) / 2) {
                    return item;
                }

                continue;
            }

            const bounds = getBounds(item);

            if (
                bounds &&
                pos.x >= bounds.x - tolerance &&
                pos.x <= bounds.x + bounds.width + tolerance &&
                pos.y >= bounds.y - tolerance &&
                pos.y <= bounds.y + bounds.height + tolerance
            ) {
                return item;
            }
        }

        return null;
    }, [getBounds, layers]);

    const getGroupIds = (item) => {
        if (!item) return [];
        if (!item.groupId) return [item.id];
        return strokesRef.current.filter(s => s.groupId === item.groupId).map(s => s.id);
    };

    const drawArrow = (ctx, start, end, width) => {
        const angle = Math.atan2(end.y - start.y, end.x - start.x);
        const head = Math.max(10, width * 5);
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.lineTo(end.x - head * Math.cos(angle - Math.PI / 6), end.y - head * Math.sin(angle - Math.PI / 6));
        ctx.moveTo(end.x, end.y);
        ctx.lineTo(end.x - head * Math.cos(angle + Math.PI / 6), end.y - head * Math.sin(angle + Math.PI / 6));
        ctx.stroke();
    };

    const drawRoundedRectangle = (ctx, start, end) => {
        const x = Math.min(start.x, end.x);
        const y = Math.min(start.y, end.y);
        const width = Math.abs(end.x - start.x);
        const height = Math.abs(end.y - start.y);

        const radius = Math.min(18, width / 4, height / 4);

        ctx.beginPath();

        ctx.roundRect(
            x,
            y,
            Math.max(width, 1),
            Math.max(height, 1),
            Math.max(0, radius)
        );
    };

    const drawItem = (ctx, item) => {
        ctx.save();
        ctx.globalAlpha = item.opacity ?? 1;
        ctx.lineWidth = item.width || 2;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.strokeStyle = item.color || "#c4b5fd";
        ctx.fillStyle = item.fillColor || "transparent";
        if (item.type === "eraser") ctx.globalCompositeOperation = "destination-out";
        if (item.type === "draw" || item.type === "eraser") {
            const points = item.points || [];
            if (points.length) {
                ctx.beginPath();
                ctx.moveTo(points[0].x, points[0].y);
                points.forEach(p => ctx.lineTo(p.x, p.y));
                ctx.stroke();
            }
        } else if (item.type === "text") {
            ctx.globalCompositeOperation = "source-over";
            ctx.fillStyle = item.color || "#c4b5fd";
            ctx.font = `${item.bold ? "bold " : ""}${item.fontSize || 24}px Arial, sans-serif`;
            ctx.textBaseline = "top";
            const lineHeight = (item.fontSize || 24) * 1.35;
            (item.text || "").split("\n").forEach((line, i) => ctx.fillText(line, item.x, item.y + i * lineHeight));

        } else if (item.type === "stickyNote") {
            ctx.globalCompositeOperation = "source-over";

            const width = item.width || 200;
            const height = item.height || 150;

            // Sticky note background
            ctx.fillStyle = item.noteColor || "#fef08a";
            ctx.fillRect(item.x, item.y, width, height);

            // Sticky note border
            ctx.strokeStyle = "rgba(0,0,0,0.12)";
            ctx.lineWidth = 1;
            ctx.strokeRect(item.x, item.y, width, height);

            // Sticky note text
            ctx.fillStyle = item.textColor || "#27272a";
            ctx.font = `${item.bold ? "bold " : ""}${item.fontSize || 16}px Arial, sans-serif`;
            ctx.textBaseline = "top";

            const padding = 12;
            const lineHeight = (item.fontSize || 16) * 1.4;
            const maxWidth = width - padding * 2;

            const words = (item.text || "").split(/\s+/);
            let lines = [];
            let currentLine = "";

            words.forEach(word => {
                const testLine = currentLine ? `${currentLine} ${word}` : word;

                if (ctx.measureText(testLine).width > maxWidth && currentLine) {
                    lines.push(currentLine);
                    currentLine = word;
                } else {
                    currentLine = testLine;
                }
            });

            if (currentLine) lines.push(currentLine);

            lines.forEach((line, index) => {
                ctx.fillText(
                    line,
                    item.x + padding,
                    item.y + padding + index * lineHeight,
                    maxWidth
                );
            });

        } else if (item.type === "connector") {
            const points = getConnectorPoints(item);

            if (points) {
                ctx.globalCompositeOperation = "source-over";
                drawArrow(ctx, points.start, points.end, item.width || 2);
            }
        } else if (
            ["rectangle", "roundedRectangle", "circle", "arrow"].includes(item.type) &&
            item.start &&
            item.end
        ) {
            ctx.beginPath();

            if (item.type === "rectangle") {
                ctx.rect(
                    item.start.x,
                    item.start.y,
                    item.end.x - item.start.x,
                    item.end.y - item.start.y
                );

                if (item.fillEnabled) ctx.fill();
                ctx.stroke();

            } else if (item.type === "roundedRectangle") {
                drawRoundedRectangle(ctx, item.start, item.end);

                if (item.fillEnabled) ctx.fill();
                ctx.stroke();

            } else if (item.type === "circle") {
                const rx = Math.abs(item.end.x - item.start.x) / 2;
                const ry = Math.abs(item.end.y - item.start.y) / 2;

                ctx.ellipse(
                    (item.start.x + item.end.x) / 2,
                    (item.start.y + item.end.y) / 2,
                    Math.max(rx, 1),
                    Math.max(ry, 1),
                    0,
                    0,
                    Math.PI * 2
                );

                if (item.fillEnabled) ctx.fill();
                ctx.stroke();

            } else {
                drawArrow(ctx, item.start, item.end, item.width || 2);
            }
        }
        ctx.restore();
    };

    const redrawCanvas = useCallback(() => {
        const canvas = canvasRef.current;
        const viewport = viewportRef.current;
        if (!canvas || !viewport) return;
        const ctx = canvas.getContext("2d");
        const ratio = window.devicePixelRatio || 1;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const view = viewRef.current;
        ctx.setTransform(ratio * view.scale, 0, 0, ratio * view.scale, ratio * view.x, ratio * view.y);
        strokesRef.current
            .filter(item => isLayerVisible(item.layerId))
            .sort((a, b) => layers.findIndex(layer => layer.id === (a.layerId || DEFAULT_LAYER)) - layers.findIndex(layer => layer.id === (b.layerId || DEFAULT_LAYER)))
            .forEach(item => drawItem(ctx, item));

        const bounds = getSelectionBounds();
        if (bounds) {
            ctx.save();
            ctx.globalCompositeOperation = "source-over";
            ctx.globalAlpha = 1;
            ctx.strokeStyle = "#67e8f9";
            ctx.lineWidth = 1.5 / view.scale;
            ctx.setLineDash([6 / view.scale, 4 / view.scale]);
            const pad = 7 / view.scale;
            ctx.strokeRect(bounds.x - pad, bounds.y - pad, bounds.width + pad * 2, bounds.height + pad * 2);
            ctx.setLineDash([]);
            const handleSize = 8 / view.scale;
            // Bottom-right resize handle
            const corners = [[bounds.x + bounds.width + pad, bounds.y + bounds.height + pad]];
            ctx.fillStyle = "#09090f";
            ctx.strokeStyle = "#67e8f9";
            corners.forEach(([x, y]) => {
                ctx.beginPath();
                ctx.rect(x - handleSize / 2, y - handleSize / 2, handleSize, handleSize);
                ctx.fill();
                ctx.stroke();
            });
            ctx.restore();
        }
    }, [getSelectionBounds, layers]);

    useEffect(() => { redrawCanvas(); }, [redrawCanvas, selectedIds, historyVersion, zoom, layers]);

    useEffect(() => {
        const loadSpaceboards = async () => {
            let localBoards = [
                {
                    id: "board-main",
                    name: "My Spaceboard",
                    items: []
                }
            ];

            let localLayers = [
                {
                    id: DEFAULT_LAYER,
                    name: "Layer 1",
                    visible: true,
                    locked: false
                }
            ];

            let localActiveLayerId = DEFAULT_LAYER;
            let localActiveBoardId = "board-main";

            // STEP 1: Recover existing local data
            try {
                const saved = localStorage.getItem(STORAGE_KEY);

                if (saved) {
                    const parsed = JSON.parse(saved);

                    if (Array.isArray(parsed)) {
                        localBoards = [
                            {
                                id: "board-main",
                                name: "My Spaceboard",
                                items: parsed
                            }
                        ];
                    } else if (parsed && Array.isArray(parsed.boards)) {
                        localBoards = parsed.boards.map(board => ({
                            ...board,
                            items: (board.items || []).map(item => ({
                                ...item,
                                id: item.id || makeId(),
                                layerId: item.layerId || DEFAULT_LAYER
                            }))
                        }));

                        if (Array.isArray(parsed.layers) && parsed.layers.length) {
                            localLayers = parsed.layers;
                        }

                        localActiveLayerId = parsed.activeLayerId || DEFAULT_LAYER;
                        localActiveBoardId = parsed.activeBoardId || "board-main";
                    }
                }
            } catch (error) {
                console.error("Unable to recover local Spaceboard:", error);
            }

            // Restore local data temporarily
            if (!localBoards.length) {
                localBoards = [
                    {
                        id: "board-main",
                        name: "My Spaceboard",
                        items: []
                    }
                ];
            }

            const localSelectedBoard = localBoards.find(
                board => board.id === localActiveBoardId
            ) || localBoards[0];

            setBoards(localBoards);
            setActiveBoardId(localSelectedBoard.id);
            setLayers(localLayers);
            setActiveLayerId(localActiveLayerId);
            strokesRef.current = localSelectedBoard.items || [];

            redrawCanvas();

            // STEP 2: Fetch cloud data
            try {
                const cloudDocuments = await getSpaceboards();

                let cloudBoards = [];

                if (cloudDocuments.length > 0) {
                    // Cloud already contains boards.
                    // Never overwrite populated cloud data with local data.
                    cloudBoards = cloudDocuments.map(mapCloudBoard);
                } else {
                    // Cloud is empty: safely migrate local boards.
                    for (const board of localBoards) {
                        const created = await createSpaceboard(
                            getCloudBoardData(
                                board,
                                localLayers,
                                localActiveLayerId
                            )
                        );

                        cloudBoards.push(mapCloudBoard(created));
                    }
                }

                if (!cloudBoards.length) {
                    throw new Error("No Spaceboards were available after synchronization.");
                }

                // STEP 3: Restore the selected board
                const selectedBoard = cloudBoards.find(
                    board => board.id === localActiveBoardId
                ) || cloudBoards[0];

                const selectedDocument = cloudDocuments.find(
                    document =>
                        document.clientId === selectedBoard.id ||
                        document._id === selectedBoard.mongoId
                );

                const selectedLayers = selectedDocument?.layers?.length
                    ? selectedDocument.layers
                    : localLayers;

                const selectedLayerId = selectedDocument?.activeLayerId
                    || localActiveLayerId;

                setBoards(cloudBoards);
                setActiveBoardId(selectedBoard.id);
                setLayers(selectedLayers);
                setActiveLayerId(selectedLayerId);

                strokesRef.current = selectedBoard.items || [];

                // STEP 4: Update local recovery copy after successful cloud sync
                localStorage.setItem(
                    STORAGE_KEY,
                    JSON.stringify({
                        version: 2,
                        activeBoardId: selectedBoard.id,
                        boards: cloudBoards,
                        layers: selectedLayers,
                        activeLayerId: selectedLayerId
                    })
                );

                isCloudReadyRef.current = true;

                redrawCanvas();

                console.log("☁️ Spaceboards loaded successfully!");
            } catch (error) {
                console.error("Unable to synchronize Spaceboards:", error);
                console.warn("Your recovered local Spaceboard data has been preserved.");
            }
        };

        loadSpaceboards();

        return () => {
            if (cloudSaveTimerRef.current) {
                clearTimeout(cloudSaveTimerRef.current);
            }
        };
    }, []);

    useEffect(() => {
        const canvas = canvasRef.current;
        const viewport = viewportRef.current;
        if (!canvas || !viewport) return;
        const resize = () => {
            const ratio = window.devicePixelRatio || 1;
            canvas.width = Math.round(viewport.clientWidth * ratio);
            canvas.height = Math.round(viewport.clientHeight * ratio);
            canvas.style.width = `${viewport.clientWidth}px`;
            canvas.style.height = `${viewport.clientHeight}px`;
            redrawCanvas();
        };
        resize();
        const observer = new ResizeObserver(resize);
        observer.observe(viewport);
        return () => observer.disconnect();
    }, [redrawCanvas]);

    const getWorldPosition = (event) => {
        const rect = viewportRef.current.getBoundingClientRect();
        const view = viewRef.current;
        return { x: (event.clientX - rect.left - view.x) / view.scale, y: (event.clientY - rect.top - view.y) / view.scale };
    };

    const zoomAtPoint = (newScale, screenX, screenY) => {
        const view = viewRef.current;
        newScale = Math.max(0.2, Math.min(newScale, 4));
        const wx = (screenX - view.x) / view.scale;
        const wy = (screenY - view.y) / view.scale;
        view.x = screenX - wx * newScale;
        view.y = screenY - wy * newScale;
        view.scale = newScale;
        setZoom(Math.round(newScale * 100));
        redrawCanvas();
    };

    const handleWheel = (event) => {
        event.preventDefault();
        const rect = viewportRef.current.getBoundingClientRect();
        zoomAtPoint(viewRef.current.scale * (event.deltaY < 0 ? 1.1 : 0.9), event.clientX - rect.left, event.clientY - rect.top);
    };

    const pointInResizeHandle = (pos, bounds) => {
        if (!bounds) return false;
        const pad = 7 / viewRef.current.scale;
        const size = 12 / viewRef.current.scale;
        const x = bounds.x + bounds.width + pad;
        const y = bounds.y + bounds.height + pad;
        return Math.abs(pos.x - x) <= size && Math.abs(pos.y - y) <= size;
    };

    const translateItem = (item, dx, dy) => {
        if (
            item.type === "text" ||
            item.type === "stickyNote"
        ) {
            item.x += dx;
            item.y += dy;
        }

        if (item.points) {
            item.points = item.points.map(p => ({
                x: p.x + dx,
                y: p.y + dy
            }));
        }

        if (item.start && item.end) {
            item.start = {
                x: item.start.x + dx,
                y: item.start.y + dy
            };

            item.end = {
                x: item.end.x + dx,
                y: item.end.y + dy
            };
        }
    };

    const scaleItem = (item, origin, sx, sy) => {
        const scalePoint = p => ({
            x: origin.x + (p.x - origin.x) * sx,
            y: origin.y + (p.y - origin.y) * sy
        });

        if (item.type === "stickyNote") {
            const p = scalePoint({
                x: item.x,
                y: item.y
            });

            item.x = p.x;
            item.y = p.y;

            item.width = Math.max(
                100,
                (item.width || 200) * Math.abs(sx)
            );

            item.height = Math.max(
                80,
                (item.height || 150) * Math.abs(sy)
            );

            return;
        }

        if (item.type === "text") {
            const p = scalePoint({
                x: item.x,
                y: item.y
            });

            item.x = p.x;
            item.y = p.y;

            item.fontSize = Math.max(
                8,
                (item.fontSize || 24) * Math.max(sx, sy)
            );
        }

        if (item.points) {
            item.points = item.points.map(scalePoint);
        }

        if (item.start && item.end) {
            item.start = scalePoint(item.start);
            item.end = scalePoint(item.end);
        }

        if (item.width) {
            item.width = Math.max(
                1,
                item.width * Math.max(sx, sy)
            );
        }
    };

    const handlePointerDown = (event) => {
        const viewport = viewportRef.current;

        if (event.button === 1 || event.button === 2 || spacePanRef.current) {
            event.preventDefault();
            isPanningRef.current = true;
            viewport.setPointerCapture(event.pointerId);
            panStartRef.current = {
                x: event.clientX,
                y: event.clientY,
                viewX: viewRef.current.x,
                viewY: viewRef.current.y
            };
            viewport.style.cursor = "grabbing";
            return;
        }

        if (event.button !== 0) return;

        const pos = getWorldPosition(event);

        if (activeTool === "laser") {
            setLaserPoint({ x: event.clientX, y: event.clientY });
            clearTimeout(laserTimerRef.current);
            laserTimerRef.current = setTimeout(() => setLaserPoint(null), 1200);
            return;
        }

        // CONNECTOR TOOL
        if (activeTool === "connector") {
            const hit = findItemAt(pos);

            const isShape = hit && [
                "rectangle",
                "roundedRectangle",
                "circle"
            ].includes(hit.type);

            if (!isShape || isLayerLocked(hit.layerId)) return;
            if (isLayerLocked(activeLayerId)) return;

            connectorDraftRef.current = {
                fromId: hit.id,
                position: pos
            };

            viewport.setPointerCapture(event.pointerId);
            viewport.style.cursor = "crosshair";
            return;
        }

        if (activeTool === "select") {
            const bounds = getSelectionBounds();

            if (selectedIdsRef.current.length && pointInResizeHandle(pos, bounds)) {
                pushHistory();
                isResizingRef.current = true;
                resizeStartRef.current = {
                    bounds: clone(bounds),
                    items: clone(strokesRef.current.filter(s =>
                        selectedIdsRef.current.includes(s.id)
                    ))
                };
                viewport.setPointerCapture(event.pointerId);
                return;
            }

            const hit = findItemAt(pos);

            if (hit && isLayerLocked(hit.layerId)) return;

            if (hit) {
                let ids = getGroupIds(hit);

                if (event.shiftKey) {
                    const next = selectedIdsRef.current.includes(hit.id)
                        ? selectedIdsRef.current.filter(id => !ids.includes(id))
                        : [...new Set([...selectedIdsRef.current, ...ids])];

                    setSelectedIds(next);

                    if (!next.includes(hit.id)) return;

                    ids = next;
                } else if (!selectedIdsRef.current.includes(hit.id)) {
                    setSelectedIds(ids);
                }

                pushHistory();
                isMovingRef.current = true;
                moveLastPositionRef.current = pos;
                viewport.setPointerCapture(event.pointerId);
                viewport.style.cursor = "grabbing";
            } else if (!event.shiftKey) {
                setSelectedIds([]);
            }

            redrawCanvas();
            return;
        }

        if (isLayerLocked(activeLayerId) && activeTool !== "select") {
            return;
        }

        if (activeTool === "text") {
            const rect = viewport.getBoundingClientRect();

            setTextEditor({
                x: pos.x,
                y: pos.y,
                screenX: event.clientX - rect.left,
                screenY: event.clientY - rect.top,
                value: ""
            });
            return;
        }

        if (activeTool === "stickyNote") {
            const rect = viewport.getBoundingClientRect();

            setTextEditor({
                mode: "sticky",
                x: pos.x,
                y: pos.y,
                screenX: event.clientX - rect.left,
                screenY: event.clientY - rect.top,
                width: 200,
                height: 150,
                value: ""
            });

            return;
        }

        if (![
            "draw",
            "eraser",
            "roundedRectangle",
            "circle",
            "arrow"
        ].includes(activeTool)) return;

        event.preventDefault();
        pushHistory();
        viewport.setPointerCapture(event.pointerId);

        const scale = viewRef.current.scale;
        let item;

        if (activeTool === "draw") {
            const multiplier = brush === "marker"
                ? 2.2
                : brush === "highlighter"
                    ? 5
                    : 1;

            item = {
                id: makeId(),
                layerId: activeLayerId,
                type: "draw",
                brush,
                color,
                width: (brushSize * multiplier) / scale,
                opacity: brush === "highlighter"
                    ? Math.min(opacity / 100, 0.28)
                    : opacity / 100,
                points: [pos]
            };
        } else if (activeTool === "eraser") {
            item = {
                id: makeId(),
                layerId: activeLayerId,
                type: "eraser",
                width: brushSize * 5 / scale,
                points: [pos]
            };
        } else {
            item = {
                id: makeId(),
                layerId: activeLayerId,
                type: activeTool,
                color,
                width: brushSize / scale,
                opacity: opacity / 100,
                fillEnabled,
                fillColor,
                start: pos,
                end: pos
            };
        }

        strokesRef.current.push(item);
        currentStrokeRef.current = item;
        isDrawingRef.current = true;

        redrawCanvas();
    };

    const handlePointerMove = (event) => {
        if (activeTool === "laser" && event.buttons === 1) {
            setLaserPoint({ x: event.clientX, y: event.clientY });
            clearTimeout(laserTimerRef.current);
            laserTimerRef.current = setTimeout(() => setLaserPoint(null), 1200);
            return;
        }

        if (isPanningRef.current) {
            viewRef.current.x = panStartRef.current.viewX +
                event.clientX - panStartRef.current.x;

            viewRef.current.y = panStartRef.current.viewY +
                event.clientY - panStartRef.current.y;

            redrawCanvas();
            return;
        }

        // Update connector's temporary endpoint
        if (connectorDraftRef.current) {
            connectorDraftRef.current.position = getWorldPosition(event);
            return;
        }

        if (isResizingRef.current && resizeStartRef.current) {
            const start = resizeStartRef.current;
            const pos = getWorldPosition(event);
            const old = start.bounds;

            const sx = Math.max(
                0.05,
                (pos.x - old.x) / Math.max(1, old.width)
            );

            const sy = Math.max(
                0.05,
                (pos.y - old.y) / Math.max(1, old.height)
            );

            const originals = new Map(
                start.items.map(item => [item.id, item])
            );

            strokesRef.current = strokesRef.current.map(item => {
                const original = originals.get(item.id);

                if (!original) return item;

                const copy = clone(original);

                scaleItem(copy, { x: old.x, y: old.y }, sx, sy);

                return copy;
            });

            redrawCanvas();
            return;
        }

        if (isMovingRef.current) {
            const pos = getWorldPosition(event);
            const prev = moveLastPositionRef.current;

            if (prev) {
                const dx = pos.x - prev.x;
                const dy = pos.y - prev.y;

                strokesRef.current
                    .filter(s => selectedIdsRef.current.includes(s.id))
                    .forEach(s => translateItem(s, dx, dy));

                moveLastPositionRef.current = pos;
                redrawCanvas();
            }

            return;
        }

        if (!isDrawingRef.current || !currentStrokeRef.current) return;

        const pos = getWorldPosition(event);
        const item = currentStrokeRef.current;

        if (item.points) {
            item.points.push(pos);
        } else {
            item.end = pos;
        }

        redrawCanvas();
    };

    const handlePointerUp = (event) => {
        const viewport = viewportRef.current;

        // Finish connector creation
        if (connectorDraftRef.current) {
            const draft = connectorDraftRef.current;
            const pos = getWorldPosition(event);
            const target = findItemAt(pos);

            const isValidTarget = target &&
                target.id !== draft.fromId &&
                [
                    "rectangle",
                    "roundedRectangle",
                    "circle"
                ].includes(target.type);

            if (isValidTarget) {
                pushHistory();

                strokesRef.current.push({
                    id: makeId(),
                    layerId: activeLayerId,
                    type: "connector",
                    fromId: draft.fromId,
                    toId: target.id,
                    color,
                    width: brushSize / viewRef.current.scale,
                    opacity: opacity / 100
                });

                saveBoard();
            }

            connectorDraftRef.current = null;

            if (viewport) {
                viewport.style.cursor = "";
            }

            redrawCanvas();
        }

        if (isPanningRef.current) {
            isPanningRef.current = false;
            viewport.style.cursor = "";
        }

        if (isMovingRef.current) {
            isMovingRef.current = false;
            moveLastPositionRef.current = null;
            viewport.style.cursor = "";
            saveBoard();
        }

        if (isResizingRef.current) {
            isResizingRef.current = false;
            resizeStartRef.current = null;
            saveBoard();
        }

        if (isDrawingRef.current) {
            isDrawingRef.current = false;
            currentStrokeRef.current = null;
            saveBoard();
        }

        if (viewport?.hasPointerCapture(event.pointerId)) {
            viewport.releasePointerCapture(event.pointerId);
        }
    };

    const placeText = () => {
        if (!textEditor) return;

        const value = textEditor.value.trim();

        if (value) {
            pushHistory();

            if (textEditor.mode === "sticky") {
                strokesRef.current.push({
                    id: makeId(),
                    layerId: activeLayerId,
                    type: "stickyNote",
                    text: value,
                    x: textEditor.x,
                    y: textEditor.y,
                    width: textEditor.width || 200,
                    height: textEditor.height || 150,
                    noteColor: "#fef08a",
                    textColor: "#27272a",
                    fontSize: 16,
                    bold: false,
                    opacity: 1
                });
            } else {
                strokesRef.current.push({
                    id: makeId(),
                    layerId: activeLayerId,
                    type: "text",
                    text: value,
                    x: textEditor.x,
                    y: textEditor.y,
                    color,
                    fontSize: textSize,
                    bold: textBold,
                    opacity: opacity / 100
                });
            }

            saveBoard();
            redrawCanvas();
        }

        setTextEditor(null);
    };

    const handleTextKeyDown = (event) => {
        if (event.key === "Escape") setTextEditor(null);
        if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); placeText(); }
    };

    const undo = () => {
        if (!undoStackRef.current.length) return;
        redoStackRef.current.push(clone(strokesRef.current));
        strokesRef.current = undoStackRef.current.pop();
        setCanUndo(undoStackRef.current.length > 0);
        setCanRedo(true);
        setSelectedIds([]);
        setHistoryVersion(v => v + 1);
        saveBoard();
    };

    const redo = () => {
        if (!redoStackRef.current.length) return;
        undoStackRef.current.push(clone(strokesRef.current));
        strokesRef.current = redoStackRef.current.pop();
        setCanUndo(true);
        setCanRedo(redoStackRef.current.length > 0);
        setSelectedIds([]);
        setHistoryVersion(v => v + 1);
        saveBoard();
    };

    const groupSelection = () => {
        if (selectedIds.length < 2) return;
        pushHistory();
        const groupId = makeId();
        strokesRef.current.forEach(item => { if (selectedIds.includes(item.id)) item.groupId = groupId; });
        saveBoard();
        redrawCanvas();
    };

    const ungroupSelection = () => {
        const groups = new Set(strokesRef.current.filter(s => selectedIds.includes(s.id) && s.groupId).map(s => s.groupId));
        if (!groups.size) return;
        pushHistory();
        strokesRef.current.forEach(item => { if (groups.has(item.groupId)) delete item.groupId; });
        saveBoard();
        redrawCanvas();
    };

    const deleteSelection = () => {
        if (!selectedIds.length) return;

        pushHistory();

        const deletedIds = new Set(selectedIds);

        strokesRef.current = strokesRef.current.filter(item => {
            // Delete selected objects
            if (deletedIds.has(item.id)) {
                return false;
            }

            // Remove connectors attached to deleted shapes
            if (item.type === "connector") {
                if (
                    deletedIds.has(item.fromId) ||
                    deletedIds.has(item.toId)
                ) {
                    return false;
                }
            }

            return true;
        });

        setSelectedIds([]);

        saveBoard();
        redrawCanvas();
    };

    const copySelection = () => {
        clipboardRef.current = clone(strokesRef.current.filter(s => selectedIds.includes(s.id)));
    };

    const pasteSelection = () => {
        if (!clipboardRef.current.length) return;
        pushHistory();
        const groupMap = new Map();
        const copies = clipboardRef.current.map(item => {
            const copy = clone(item);
            const oldId = copy.id;
            copy.id = makeId();
            if (copy.groupId) {
                if (!groupMap.has(copy.groupId)) groupMap.set(copy.groupId, makeId());
                copy.groupId = groupMap.get(copy.groupId);
            }
            translateItem(copy, 24 / viewRef.current.scale, 24 / viewRef.current.scale);
            return copy;
        });
        strokesRef.current.push(...copies);
        setSelectedIds(copies.map(s => s.id));
        saveBoard();
        redrawCanvas();
    };

    const duplicateSelection = () => { copySelection(); pasteSelection(); };

    const selectAll = () => setSelectedIds(strokesRef.current.map(s => s.id));

    const changeSelected = (patch) => {
        if (!selectedIds.length) return;
        pushHistory();
        strokesRef.current.forEach(item => { if (selectedIds.includes(item.id)) Object.assign(item, patch); });
        saveBoard();
        redrawCanvas();
    };

    const addLayer = () => {
        const layer = { id: makeId(), name: `Layer ${layers.length + 1}`, visible: true, locked: false };
        const next = [...layers, layer]; setLayers(next); setActiveLayerId(layer.id);
        const savedBoards = boards.map(board => board.id === activeBoardId ? { ...board, items: clone(strokesRef.current) } : board);
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, activeBoardId, boards: savedBoards, layers: next, activeLayerId: layer.id }));
    };
    const updateLayer = (id, patch) => { const next = layers.map(layer => layer.id === id ? { ...layer, ...patch } : layer); setLayers(next); const savedBoards = boards.map(board => board.id === activeBoardId ? { ...board, items: clone(strokesRef.current) } : board); localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, activeBoardId, boards: savedBoards, layers: next, activeLayerId })); redrawCanvas(); };
    const deleteLayer = (id) => {
        if (layers.length <= 1) return;
        const fallback = layers.find(layer => layer.id !== id);
        strokesRef.current = strokesRef.current.map(item => item.layerId === id ? { ...item, layerId: fallback.id } : item);
        const next = layers.filter(layer => layer.id !== id); setLayers(next); if (activeLayerId === id) setActiveLayerId(fallback.id); saveBoard(); redrawCanvas();
    };
    const reorderLayer = (id, direction) => {
        const index = layers.findIndex(layer => layer.id === id); const target = index + direction;
        if (target < 0 || target >= layers.length) return;
        const next = [...layers];[next[index], next[target]] = [next[target], next[index]]; setLayers(next); saveBoard();
    };

    const createBoard = async () => {
        const board = {
            id: makeId(),
            name: `Board ${boards.length + 1}`,
            items: []
        };

        // Preserve the current board's latest canvas contents
        const currentBoards = boards.map(item =>
            item.id === activeBoardId
                ? {
                    ...item,
                    items: clone(strokesRef.current)
                }
                : item
        );

        const next = [...currentBoards, board];

        // Cancel any pending save for the previous active board
        if (cloudSaveTimerRef.current) {
            clearTimeout(cloudSaveTimerRef.current);
        }

        // Switch to the new board
        setBoards(next);
        setActiveBoardId(board.id);

        strokesRef.current = [];

        setSelectedIds([]);
        undoStackRef.current = [];
        redoStackRef.current = [];

        setCanUndo(false);
        setCanRedo(false);

        // Save locally immediately
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
                version: 2,
                activeBoardId: board.id,
                boards: next,
                layers,
                activeLayerId
            })
        );

        // Synchronize with MongoDB when cloud loading is complete
        if (isCloudReadyRef.current) {
            try {
                // Save the previous board before switching permanently
                const previousBoard = currentBoards.find(
                    item => item.id === activeBoardId
                );

                if (previousBoard) {
                    const previousData = getCloudBoardData(
                        previousBoard,
                        layers,
                        activeLayerId
                    );

                    if (previousBoard.mongoId) {
                        await updateSpaceboard(
                            previousBoard.mongoId,
                            previousData
                        );
                    } else {
                        const savedPrevious = await createSpaceboard(previousData);

                        previousBoard.mongoId = savedPrevious._id;
                    }
                }

                // Create the new board in MongoDB
                const savedBoard = await createSpaceboard(
                    getCloudBoardData(board, layers, activeLayerId)
                );

                const updatedBoards = next.map(item =>
                    item.id === board.id
                        ? {
                            ...item,
                            mongoId: savedBoard._id
                        }
                        : item
                );

                setBoards(updatedBoards);

                localStorage.setItem(
                    STORAGE_KEY,
                    JSON.stringify({
                        version: 2,
                        activeBoardId: board.id,
                        boards: updatedBoards,
                        layers,
                        activeLayerId
                    })
                );

                console.log("☁️ New Spaceboard created in cloud!");
            } catch (error) {
                console.error(
                    "Unable to create Spaceboard in cloud:",
                    error
                );
            }
        }

        redrawCanvas();
    };

    const switchBoard = async (id) => {
        const nextBoards = boards.map(item =>
            item.id === activeBoardId
                ? {
                    ...item,
                    items: clone(strokesRef.current)
                }
                : item
        );

        const currentBoard = nextBoards.find(
            item => item.id === activeBoardId
        );

        const targetBoard = nextBoards.find(
            item => item.id === id
        );

        if (!targetBoard) return;

        // Cancel pending saves before switching
        if (cloudSaveTimerRef.current) {
            clearTimeout(cloudSaveTimerRef.current);
        }

        // Update local state
        setBoards(nextBoards);
        setActiveBoardId(id);

        strokesRef.current = clone(targetBoard.items || []);

        setSelectedIds([]);
        undoStackRef.current = [];
        redoStackRef.current = [];

        setCanUndo(false);
        setCanRedo(false);

        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
                version: 2,
                activeBoardId: id,
                boards: nextBoards,
                layers,
                activeLayerId
            })
        );

        // Synchronize the board we're leaving
        if (isCloudReadyRef.current && currentBoard) {
            try {
                const currentData = getCloudBoardData(
                    currentBoard,
                    layers,
                    activeLayerId
                );

                if (currentBoard.mongoId) {
                    await updateSpaceboard(
                        currentBoard.mongoId,
                        currentData
                    );
                } else {
                    const saved = await createSpaceboard(currentData);

                    currentBoard.mongoId = saved._id;
                }

                // Synchronize the newly selected board's latest data
                if (!targetBoard.mongoId) {
                    const saved = await createSpaceboard(
                        getCloudBoardData(
                            targetBoard,
                            layers,
                            activeLayerId
                        )
                    );

                    targetBoard.mongoId = saved._id;
                }

                setBoards([...nextBoards]);

                localStorage.setItem(
                    STORAGE_KEY,
                    JSON.stringify({
                        version: 2,
                        activeBoardId: id,
                        boards: nextBoards,
                        layers,
                        activeLayerId
                    })
                );
            } catch (error) {
                console.error(
                    "Unable to synchronize board switching:",
                    error
                );
            }
        }

        redrawCanvas();
    };

    const renameBoard = async (name) => {
        const next = boards.map(board =>
            board.id === activeBoardId
                ? { ...board, name }
                : board
        );

        setBoards(next);

        // Update local backup immediately
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
                version: 2,
                activeBoardId,
                boards: next,
                layers,
                activeLayerId
            })
        );

        // Synchronize renamed board with MongoDB
        if (!isCloudReadyRef.current) return;

        try {
            const activeBoard = next.find(
                board => board.id === activeBoardId
            );

            if (!activeBoard) return;

            const cloudData = getCloudBoardData(
                {
                    ...activeBoard,
                    items: clone(strokesRef.current)
                },
                layers,
                activeLayerId
            );

            if (activeBoard.mongoId) {
                await updateSpaceboard(
                    activeBoard.mongoId,
                    cloudData
                );
            } else {
                const saved = await createSpaceboard(cloudData);

                activeBoard.mongoId = saved._id;
                setBoards([...next]);

                localStorage.setItem(
                    STORAGE_KEY,
                    JSON.stringify({
                        version: 2,
                        activeBoardId,
                        boards: next,
                        layers,
                        activeLayerId
                    })
                );
            }

            console.log("☁️ Spaceboard renamed in cloud!");
        } catch (error) {
            console.error(
                "Unable to rename Spaceboard in cloud:",
                error
            );
        }
    };

    const deleteBoard = async (id = activeBoardId) => {
        // Prevent deleting the last remaining board
        if (boards.length <= 1) {
            alert("You must keep at least one Spaceboard.");
            return;
        }

        const boardToDelete = boards.find(board => board.id === id);

        if (!boardToDelete) return;

        // Ask for confirmation
        const confirmed = window.confirm(
            `Are you sure you want to delete "${boardToDelete.name}"? This action cannot be undone.`
        );

        if (!confirmed) return;

        // Wait until cloud loading is complete
        if (!isCloudReadyRef.current) {
            alert("Please wait until Spaceboard synchronization finishes.");
            return;
        }

        try {
            // Delete the MongoDB document first
            if (boardToDelete.mongoId) {
                await deleteSpaceboard(boardToDelete.mongoId);
            }

            // Remove the board from local state
            const nextBoards = boards.filter(
                board => board.id !== id
            );

            // If the active board was deleted, select another board
            const nextActiveBoardId = id === activeBoardId
                ? nextBoards[0].id
                : activeBoardId;

            const nextActiveBoard = nextBoards.find(
                board => board.id === nextActiveBoardId
            );

            if (cloudSaveTimerRef.current) {
                clearTimeout(cloudSaveTimerRef.current);
            }

            setBoards(nextBoards);
            setActiveBoardId(nextActiveBoardId);

            // Restore the selected board's canvas
            if (id === activeBoardId) {
                strokesRef.current = clone(nextActiveBoard.items || []);

                setSelectedIds([]);
                undoStackRef.current = [];
                redoStackRef.current = [];

                setCanUndo(false);
                setCanRedo(false);
            }

            // Update local recovery data
            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify({
                    version: 2,
                    activeBoardId: nextActiveBoardId,
                    boards: nextBoards,
                    layers,
                    activeLayerId
                })
            );

            redrawCanvas();

            console.log("☁️ Spaceboard deleted successfully!");
        } catch (error) {
            console.error("Unable to delete Spaceboard:", error);
            alert("Unable to delete this Spaceboard. Please try again.");
        }
    };

    const addTemplate = (template) => {
        pushHistory(); const center = { x: (viewportRef.current.clientWidth / 2 - viewRef.current.x) / viewRef.current.scale, y: (viewportRef.current.clientHeight / 2 - viewRef.current.y) / viewRef.current.scale };
        const items = template === "mindmap" ? [
            { type: "roundRectangle", start: { x: center.x - 90, y: center.y - 35 }, end: { x: center.x + 90, y: center.y + 35 }, color: "#a78bfa", width: 3, fillEnabled: true, fillColor: "#24183d", opacity: 1 },
            { type: "text", text: "Central Idea", x: center.x - 65, y: center.y - 12, color: "#f5f3ff", fontSize: 20, bold: true },
            { type: "arrow", start: { x: center.x - 90, y: center.y }, end: { x: center.x - 220, y: center.y - 90 }, color: "#67e8f9", width: 3 },
            { type: "text", text: "Branch 1", x: center.x - 290, y: center.y - 110, color: "#67e8f9", fontSize: 18 },
            { type: "arrow", start: { x: center.x + 90, y: center.y }, end: { x: center.x + 220, y: center.y + 90 }, color: "#f0abfc", width: 3 },
            { type: "text", text: "Branch 2", x: center.x + 225, y: center.y + 90, color: "#f0abfc", fontSize: 18 }
        ] : template === "brainstorm" ? [
            { type: "text", text: "BRAINSTORM", x: center.x - 90, y: center.y - 170, color: "#f5f3ff", fontSize: 28, bold: true },
            ...[-2, -1, 0, 1, 2].map((n, i) => ({ type: "roundRectangle", start: { x: center.x - 260 + i * 105, y: center.y - 60 }, end: { x: center.x - 170 + i * 105, y: center.y + 100 }, color: ["#a78bfa", "#67e8f9", "#f0abfc", "#fbbf24", "#86efac"][i], width: 2, fillEnabled: true, fillColor: "#171322", opacity: 1 }))
        ] : [];
        const created = items.map(item => ({ id: makeId(), layerId: activeLayerId, opacity: 1, ...item })); strokesRef.current.push(...created); setSelectedIds(created.map(item => item.id)); saveBoard(); redrawCanvas();
    };
    const alignSelection = (mode) => {
        const bounds = getSelectionBounds(); if (!bounds || selectedIds.length < 2) return;
        pushHistory(); const chosen = strokesRef.current.filter(item => selectedIds.includes(item.id));
        const target = mode === "left" ? bounds.x : mode === "center" ? bounds.x + bounds.width / 2 : bounds.x + bounds.width;
        chosen.forEach(item => { const b = getBounds(item); if (!b) return; const current = mode === "left" ? b.x : mode === "center" ? b.x + b.width / 2 : b.x + b.width; translateItem(item, target - current, 0); }); saveBoard(); redrawCanvas();
    };

    const exportSvg = () => {
        const items = strokesRef.current.filter(item =>
            isLayerVisible(item.layerId)
        );

        const bs = items.map(getBounds).filter(Boolean);
        const pad = 40;

        const left = bs.length
            ? Math.min(...bs.map(b => b.x)) - pad
            : 0;

        const top = bs.length
            ? Math.min(...bs.map(b => b.y)) - pad
            : 0;

        const width = bs.length
            ? Math.max(1, Math.max(...bs.map(b => b.x + b.width)) - left + pad)
            : 1200;

        const height = bs.length
            ? Math.max(1, Math.max(...bs.map(b => b.y + b.height)) - top + pad)
            : 800;

        const esc = value =>
            String(value ?? "").replace(/[&<>"']/g, c => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                "\"": "&quot;",
                "'": "&apos;"
            }[c]));

        const shapes = items.map(item => {
            const opacity = item.opacity ?? 1;
            const color = item.color || "#c4b5fd";

            const sw = item.width || 2;

            // STICKY NOTE
            if (item.type === "stickyNote") {
                const noteWidth = item.width || 200;
                const noteHeight = item.height || 150;
                const padding = 12;
                const fontSize = item.fontSize || 16;
                const lineHeight = fontSize * 1.4;
                const maxTextWidth = noteWidth - padding * 2;

                const ctx = canvasRef.current?.getContext("2d");

                if (ctx) {
                    ctx.font = `${fontSize}px Arial, sans-serif`;
                }

                const lines = [];
                const paragraphs = (item.text || "").split("\n");

                paragraphs.forEach(paragraph => {
                    const words = paragraph.split(/\s+/);
                    let currentLine = "";

                    words.forEach(word => {
                        const testLine = currentLine
                            ? `${currentLine} ${word}`
                            : word;

                        const measuredWidth = ctx
                            ? ctx.measureText(testLine).width
                            : testLine.length * fontSize * 0.6;

                        if (measuredWidth > maxTextWidth && currentLine) {
                            lines.push(currentLine);
                            currentLine = word;
                        } else {
                            currentLine = testLine;
                        }
                    });

                    lines.push(currentLine);
                });

                const textLines = lines.map((line, index) => `
        <tspan
            x="${item.x + padding}"
            dy="${index === 0 ? 0 : lineHeight}"
        >${esc(line)}</tspan>
    `).join("");

                return `
        <g opacity="${opacity}">
            <rect
                x="${item.x}"
                y="${item.y}"
                width="${noteWidth}"
                height="${noteHeight}"
                fill="${item.noteColor || "#fef08a"}"
                stroke="rgba(0,0,0,0.12)"
                stroke-width="1"
            />

            <text
                x="${item.x + padding}"
                y="${item.y + padding + fontSize}"
                fill="${item.textColor || "#27272a"}"
                font-family="Arial, sans-serif"
                font-size="${fontSize}"
            >
                ${textLines}
            </text>
        </g>
    `;
            }



            // CONNECTORS
            if (item.type === "connector") {
                const points = getConnectorPoints(item);

                if (!points) return "";

                return `
                <line
                    x1="${points.start.x}"
                    y1="${points.start.y}"
                    x2="${points.end.x}"
                    y2="${points.end.y}"
                    stroke="${color}"
                    stroke-width="${sw}"
                    stroke-linecap="round"
                    opacity="${opacity}"
                />
            `;
            }

            // TEXT
            if (item.type === "text") {
                return `
                <text
                    x="${item.x}"
                    y="${item.y}"
                    fill="${color}"
                    opacity="${opacity}"
                    font-family="Arial"
                    font-size="${item.fontSize || 24}"
                    font-weight="${item.bold ? "bold" : "normal"}"
                >
                    ${(item.text || "").split("\n").map((line, i) => `
                        <tspan
                            x="${item.x}"
                            dy="${i ? (item.fontSize || 24) * 1.35 : 0}"
                        >${esc(line)}</tspan>
                    `).join("")}
                </text>
            `;
            }

            // FREEHAND DRAWING
            if (item.points?.length) {
                return `
                <polyline
                    points="${item.points.map(p => `${p.x},${p.y}`).join(" ")}"
                    fill="none"
                    stroke="${color}"
                    stroke-width="${sw}"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    opacity="${opacity}"
                />
            `;
            }

            if (!item.start || !item.end) return "";

            const x = Math.min(item.start.x, item.end.x);
            const y = Math.min(item.start.y, item.end.y);
            const w = Math.abs(item.end.x - item.start.x);
            const h = Math.abs(item.end.y - item.start.y);

            const fill = item.fillEnabled
                ? item.fillColor
                : "none";

            // ROUNDED RECTANGLE
            if (
                item.type === "rectangle" ||
                item.type === "roundedRectangle"
            ) {
                const radius = item.type === "roundedRectangle"
                    ? Math.min(18, w / 4, h / 4)
                    : 0;

                return `
                <rect
                    x="${x}"
                    y="${y}"
                    width="${w}"
                    height="${h}"
                    rx="${Math.max(0, radius)}"
                    ry="${Math.max(0, radius)}"
                    fill="${fill}"
                    stroke="${color}"
                    stroke-width="${sw}"
                    opacity="${opacity}"
                />
            `;
            }

            // CIRCLE
            if (item.type === "circle") {
                return `
                <ellipse
                    cx="${(item.start.x + item.end.x) / 2}"
                    cy="${(item.start.y + item.end.y) / 2}"
                    rx="${Math.max(1, w / 2)}"
                    ry="${Math.max(1, h / 2)}"
                    fill="${fill}"
                    stroke="${color}"
                    stroke-width="${sw}"
                    opacity="${opacity}"
                />
            `;
            }

            // ARROW
            if (item.type === "arrow") {
                return `
                <line
                    x1="${item.start.x}"
                    y1="${item.start.y}"
                    x2="${item.end.x}"
                    y2="${item.end.y}"
                    stroke="${color}"
                    stroke-width="${sw}"
                    marker-end="url(#arrowhead)"
                    opacity="${opacity}"
                />
            `;
            }

            return "";
        }).join("");

        const svg = `
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width="${width}"
            height="${height}"
            viewBox="${left} ${top} ${width} ${height}"
        >
            <defs>
                <marker
                    id="arrowhead"
                    markerWidth="10"
                    markerHeight="10"
                    refX="8"
                    refY="3"
                    orient="auto"
                >
                    <path
                        d="M0,0 L0,6 L9,3 z"
                        fill="#c4b5fd"
                    />
                </marker>
            </defs>

            <rect
                x="${left}"
                y="${top}"
                width="${width}"
                height="${height}"
                fill="#000"
            />

            ${shapes}
        </svg>
    `;

        downloadBlob(
            new Blob([svg], {
                type: "image/svg+xml;charset=utf-8"
            }),
            "svg"
        );
    };

    const exportPdf = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const printCanvas = document.createElement("canvas");
        printCanvas.width = canvas.width; printCanvas.height = canvas.height;
        const printCtx = printCanvas.getContext("2d");
        printCtx.fillStyle = "#000"; printCtx.fillRect(0, 0, printCanvas.width, printCanvas.height);
        printCtx.drawImage(canvas, 0, 0);
        const image = printCanvas.toDataURL("image/png");
        const printWindow = window.open("", "_blank");
        if (!printWindow) { alert("Please allow pop-ups to export Spaceboard as PDF."); return; }
        printWindow.document.write(`<html><head><title>Spaceboard PDF</title><style>@page{margin:0;size:landscape}html,body{margin:0;width:100%;height:100%;background:#000}img{display:block;width:100%;height:100%;object-fit:contain}</style></head><body><img src="${image}" alt="Spaceboard" /></body></html>`);
        printWindow.document.close();
        printWindow.onload = () => { printWindow.focus(); printWindow.print(); };
    };
    const downloadBlob = (blob, extension) => { const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = `scribbleSpace-${boards.find(b => b.id === activeBoardId)?.name?.replace(/[^a-z0-9-_]/gi, "-") || "board"}.${extension}`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); };

    const handleZoomIn = () => {
        const v = viewportRef.current;
        zoomAtPoint(viewRef.current.scale * 1.1, v.clientWidth / 2, v.clientHeight / 2);
    };
    const handleZoomOut = () => {
        const v = viewportRef.current;
        zoomAtPoint(viewRef.current.scale * 0.9, v.clientWidth / 2, v.clientHeight / 2);
    };
    const resetZoom = () => {
        viewRef.current = { x: 0, y: 0, scale: 1 };
        setZoom(100);
        redrawCanvas();
    };

    useEffect(() => {
        const onSpaceDown = (event) => {
            const tag = event.target?.tagName?.toLowerCase();
            if (event.code === "Space" && tag !== "textarea" && tag !== "input") {
                event.preventDefault();
                spacePanRef.current = true;
                if (viewportRef.current) viewportRef.current.style.cursor = "grab";
            }
        };
        const onSpaceUp = (event) => {
            if (event.code === "Space") {
                spacePanRef.current = false;
                if (viewportRef.current) viewportRef.current.style.cursor = "";
            }
        };
        window.addEventListener("keydown", onSpaceDown);
        window.addEventListener("keyup", onSpaceUp);
        return () => {
            window.removeEventListener("keydown", onSpaceDown);
            window.removeEventListener("keyup", onSpaceUp);
        };
    }, []);

    useEffect(() => {
        const onKeyDown = (event) => {
            const tag = event.target?.tagName?.toLowerCase();
            if (tag === "textarea" || tag === "input") return;
            const mod = event.ctrlKey || event.metaKey;
            if (mod && event.key.toLowerCase() === "z") { event.preventDefault(); event.shiftKey ? redo() : undo(); }
            else if (mod && event.key.toLowerCase() === "y") { event.preventDefault(); redo(); }
            else if (mod && event.key.toLowerCase() === "a") { event.preventDefault(); selectAll(); }
            else if (mod && event.key.toLowerCase() === "c") { event.preventDefault(); copySelection(); }
            else if (mod && event.key.toLowerCase() === "v") { event.preventDefault(); pasteSelection(); }
            else if (mod && event.key.toLowerCase() === "d") { event.preventDefault(); duplicateSelection(); }
            else if (event.key === "Delete" || event.key === "Backspace") deleteSelection();
            else if (event.key === "Escape") setSelectedIds([]);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    });

    return (
        <div className={`spaceboard-page ${focusMode ? "spaceboard-focus-page" : ""} ${presentationMode ? "spaceboard-present-page" : ""}`}>
            {!focusMode && !presentationMode && <header className="sb-topbar">
                <div className="sb-board-title">
                    <select aria-label="Choose board" value={activeBoardId} onChange={e => switchBoard(e.target.value)}>
                        {boards.map(board => <option key={board.id} value={board.id}>{board.name}</option>)}
                    </select>
                </div>
                <div className="sb-top-actions">

                    <button className="sb-more-button" title="More board options" onClick={() => setShowMoreMenu(v => !v)}>•••</button>
                </div>
                {showMoreMenu && <div className="sb-more-menu">
                    <label>Rename board<input value={boards.find(b => b.id === activeBoardId)?.name || ""} onChange={e => renameBoard(e.target.value)} /></label>
                    <button onClick={createBoard}><FilePlus size={16} /> New board</button>
                    <button
                        className="sb-delete-board"
                        onClick={() => {
                            setShowMoreMenu(false);
                            deleteBoard(activeBoardId);
                        }}
                    >
                        <Trash2 size={16} /> Delete board
                    </button>
                    <label>Template<select defaultValue="" onChange={e => { if (e.target.value) addTemplate(e.target.value); e.target.value = ""; }}><option value="">Choose template…</option><option value="mindmap">Mind Map</option><option value="brainstorm">Brainstorm</option></select></label>
                    <button onClick={exportPng}><Download size={16} /> Export PNG</button>
                    <button onClick={exportSvg}><FileImage size={16} /> Export SVG</button>
                    <button onClick={exportPdf}><FileText size={16} /> Export PDF</button>
                    <button onClick={() => { setFocusMode(true); setShowMoreMenu(false); }}><Focus size={16} /> Focus mode</button>
                    <button onClick={() => { setPresentationMode(true); setShowMoreMenu(false); }}><Presentation size={16} /> Presentation mode</button>
                    <button onClick={() => { setActiveTool(activeTool === "laser" ? "select" : "laser"); setShowMoreMenu(false); }}><Crosshair size={16} /> Laser pointer</button>
                    <button onClick={() => { document.documentElement.requestFullscreen?.(); setShowMoreMenu(false); }}><Maximize2 size={16} /> Full screen</button>
                </div>}
            </header>}

            {!focusMode && !presentationMode && <>
                <nav className="sb-tool-dock" aria-label="Spaceboard tools">
                    {tools.map(({ id, label, icon: Icon }) => <button key={id} type="button" title={label} aria-label={label} className={activeTool === id ? "active" : ""} onClick={() => setActiveTool(id)}><Icon size={20} /></button>)}
                    <span className="sb-dock-divider" />
                    <button title="More tools" onClick={() => setShowMoreMenu(v => !v)}>•••</button>
                </nav>
                <button className={`sb-layers-toggle ${showLayers ? "active" : ""}`} onClick={() => setShowLayers(v => !v)} title="Show or hide layers"><Layers size={17} /><span>Layers</span><span className="sb-chevron">⌄</span></button>
            </>}

            <div className={`spaceboard-canvas ${focusMode ? "focus-canvas" : ""} ${presentationMode ? "presentation-canvas" : ""}`}>
                {showLayers && !focusMode && !presentationMode && <aside className="spaceboard-layers-panel"><div className="layers-panel-heading"><strong>Layers</strong><button onClick={() => setShowLayers(false)} title="Close layers"><X size={15} /></button><button onClick={addLayer} title="Add layer"><Plus size={15} /></button></div>{[...layers].reverse().map(layer => <div key={layer.id} className={`layer-row ${activeLayerId === layer.id ? "active" : ""}`}><button className="layer-name" onClick={() => setActiveLayerId(layer.id)} title="Set active layer">{layer.name}</button><button title="Toggle visibility" onClick={() => updateLayer(layer.id, { visible: !layer.visible })}>{layer.visible ? <Eye size={14} /> : <EyeOff size={14} />}</button><button title="Lock/unlock" onClick={() => updateLayer(layer.id, { locked: !layer.locked })}>{layer.locked ? <Lock size={14} /> : <Unlock size={14} />}</button><button title="Move layer up" onClick={() => reorderLayer(layer.id, -1)}><ArrowUp size={14} /></button><button title="Move layer down" onClick={() => reorderLayer(layer.id, 1)}><ArrowDown size={14} /></button><button title="Delete layer" onClick={() => deleteLayer(layer.id)} disabled={layers.length === 1}><X size={14} /></button></div>)}</aside>}
                <div ref={viewportRef} className={`spaceboard-canvas-content ${["draw", "eraser", "rectangle", "circle", "arrow"].includes(activeTool) ? "drawing-mode" : ""}`} onWheel={handleWheel} onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerUp} onPointerCancel={handlePointerUp} onContextMenu={e => e.preventDefault()}>
                    <canvas ref={canvasRef} className="spaceboard-drawing-canvas" />
                    {showMinimap && !focusMode && !presentationMode && <div className="spaceboard-minimap"><button className="sb-minimap-hide" title="Hide minimap" onPointerDown={e => e.stopPropagation()} onClick={() => setShowMinimap(false)}>−</button><span>OVERVIEW</span><div className="minimap-dots">{strokesRef.current.filter(item => isLayerVisible(item.layerId)).slice(0, 120).map((item, index) => { const b = getBounds(item); return b ? <i key={item.id || index} style={{ left: `${Math.max(2, Math.min(96, (b.x + viewRef.current.x) / Math.max(1, viewportRef.current?.clientWidth) * 100))}%`, top: `${Math.max(2, Math.min(82, (b.y + viewRef.current.y) / Math.max(1, viewportRef.current?.clientHeight) * 100))}%`, background: item.color || "#a78bfa" }} /> : null })}</div></div>}
                    {laserPoint && <div className="spaceboard-laser-dot" style={{ left: laserPoint.x - viewportRef.current.getBoundingClientRect().left, top: laserPoint.y - viewportRef.current.getBoundingClientRect().top }} />}
                    {textEditor && (
                        <textarea
                            autoFocus
                            value={textEditor.value}
                            onChange={e =>
                                setTextEditor({
                                    ...textEditor,
                                    value: e.target.value
                                })
                            }
                            onKeyDown={handleTextKeyDown}
                            onPointerDown={e => e.stopPropagation()}
                            placeholder={
                                textEditor.mode === "sticky"
                                    ? "Write your sticky note..."
                                    : "Type here..."
                            }
                            style={{
                                position: "absolute",
                                left: `${textEditor.screenX}px`,
                                top: `${textEditor.screenY}px`,
                                zIndex: 10,

                                width: textEditor.mode === "sticky"
                                    ? `${textEditor.width}px`
                                    : "180px",

                                height: textEditor.mode === "sticky"
                                    ? `${textEditor.height}px`
                                    : "70px",

                                padding: "12px",
                                boxSizing: "border-box",

                                color: textEditor.mode === "sticky"
                                    ? "#27272a"
                                    : color,

                                background: textEditor.mode === "sticky"
                                    ? "#fef08a"
                                    : "rgba(15,12,30,.97)",

                                border: "1px solid #8b5cf6",
                                borderRadius: textEditor.mode === "sticky" ? "4px" : "8px",
                                outline: "none",
                                resize: "both",

                                font: textEditor.mode === "sticky"
                                    ? "16px Arial, sans-serif"
                                    : `${textBold ? "bold " : ""}${textSize}px Arial, sans-serif`,

                                lineHeight: "1.4"
                            }}
                        />
                    )}
                </div>
                {!focusMode && !presentationMode && <>
                    <div className="sb-bottom-stylebar">
                        <label className="sb-color-control" title="Stroke color"><input type="color" value={color} onChange={e => { setColor(e.target.value); if (selectedIds.length) changeSelected({ color: e.target.value }); }} /><span>Color</span></label>
                        <label className="spaceboard-control sb-compact-control"><select value={brush} onChange={e => setBrush(e.target.value)} title="Brush"><option value="pencil">Pencil</option><option value="marker">Marker</option><option value="highlighter">Highlighter</option></select></label>
                        <label className="sb-size-control"><span>{brushSize}px</span><input type="range" min="1" max="30" value={brushSize} onChange={e => setBrushSize(Number(e.target.value))} title="Thickness" /></label>
                        <label className="sb-opacity-control"><span>{opacity}%</span><input type="range" min="10" max="100" value={opacity} onChange={e => setOpacity(Number(e.target.value))} title="Opacity" /></label>
                        <button className={`spaceboard-icon-button ${fillEnabled ? "active" : ""}`} title="Toggle shape fill" onClick={() => setFillEnabled(v => !v)}>◩</button>
                        {fillEnabled && <input type="color" value={fillColor} title="Fill color" onChange={e => { setFillColor(e.target.value); if (selectedIds.length) changeSelected({ fillColor: e.target.value }); }} />}
                        {selectedIds.some(id =>
                            strokesRef.current.find(item =>
                                item.id === id && item.type === "stickyNote"
                            )
                        ) && (
                                <label className="sb-color-control" title="Sticky Note background color">
                                    <input
                                        type="color"
                                        value={
                                            strokesRef.current.find(item =>
                                                selectedIds.includes(item.id) &&
                                                item.type === "stickyNote"
                                            )?.noteColor || "#fef08a"
                                        }
                                        onChange={e => {
                                            changeSelected({ noteColor: e.target.value });
                                        }}
                                    />
                                    <span>Note Color</span>
                                </label>
                            )}
                        {activeTool === "text" || selectedIds.some(id => strokesRef.current.find(s => s.id === id)?.type === "text") ? <><input className="number-input sb-text-size" type="number" min="8" max="120" value={textSize} onChange={e => setTextSize(Math.max(8, Number(e.target.value) || 8))} title="Text size" /><button className={`spaceboard-icon-button ${textBold ? "active" : ""}`} title="Bold" onClick={() => { setTextBold(v => !v); if (selectedIds.length) changeSelected({ bold: !textBold }); }}><Bold size={17} /></button></> : null}
                    </div>
                    <div className="sb-bottom-actions">
                        <button title="Undo (Ctrl/Cmd+Z)" onClick={undo} disabled={!canUndo}><Undo2 size={18} /></button><button title="Redo (Ctrl/Cmd+Y)" onClick={redo} disabled={!canRedo}><Redo2 size={18} /></button>
                        <span className="sb-bottom-separator" />
                        <button title="Group selected" onClick={groupSelection} disabled={selectedIds.length < 2}><Group size={17} /></button><button title="Ungroup selected" onClick={ungroupSelection} disabled={!strokesRef.current.some(s => selectedIds.includes(s.id) && s.groupId)}><Ungroup size={17} /></button><button title="Duplicate selected" onClick={duplicateSelection} disabled={!selectedIds.length}><Copy size={17} /></button><button title="Delete selected" onClick={deleteSelection} disabled={!selectedIds.length}><Trash2 size={17} /></button>
                        <span className="sb-bottom-separator" />
                        <button title="Align left" onClick={() => alignSelection("left")} disabled={selectedIds.length < 2}><AlignLeft size={16} /></button><button title="Align center" onClick={() => alignSelection("center")} disabled={selectedIds.length < 2}><AlignCenter size={16} /></button><button title="Align right" onClick={() => alignSelection("right")} disabled={selectedIds.length < 2}><AlignRight size={16} /></button>
                    </div>
                    <div className="sb-zoombar"><button onClick={handleZoomOut} title="Zoom out"><ZoomOut size={17} /></button><span>{zoom}%</span><button onClick={handleZoomIn} title="Zoom in"><ZoomIn size={17} /></button><button onClick={resetZoom} title="Reset zoom"><Maximize2 size={17} /></button><button onClick={() => setShowMinimap(v => !v)} title="Toggle minimap"><Scan size={16} /></button></div>
                </>}
            </div>
            {presentationMode && <button className="spaceboard-presentation-exit" onClick={() => setPresentationMode(false)}>Exit Presentation</button>}
            {!focusMode && !presentationMode && <div className="sb-statusline">{selectedIds.length ? `${selectedIds.length} selected` : "Spaceboard · infinite canvas"} <span>Wheel: zoom · Space + drag or middle mouse: pan · {zoom}%</span></div>}
        </div>
    );
}

export default Spaceboard;


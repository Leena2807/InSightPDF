import React, { useState, useEffect, useRef, useLayoutEffect, useMemo } from 'react';
import { motion, AnimatePresence, LayoutGroup } from 'framer-motion';

// --- ICONS ---
import { 
  User, Plus, Send, LogOut, FileText, Brain, MessageSquare,
  ChevronRight, ChevronLeft, Loader2, UploadCloud, Maximize2,
  Zap, Layout, Sparkles, CheckCircle2, Trash2, AlertTriangle,
  Lightbulb, Shield, Clock, Globe, Menu, X, ZoomIn, ZoomOut,
  Minimize2, Network, RefreshCw, PanelRightClose, PanelRightOpen,
  ArrowRight, Layers, MousePointer2
} from 'lucide-react';

// --- INTERNAL REPLACEMENT FOR REACT FLOW ---
// Since we cannot import 'reactflow', we simulate the necessary parts here 
// to ensure your friend's V2 logic works without errors.

const Position = { Top: 'top', Bottom: 'bottom', Left: 'left', Right: 'right' };

const Handle = ({ type, position, className }) => {
  const base = "w-3 h-3 bg-slate-400 rounded-full border border-white absolute z-50";
  const pos = position === 'top' ? "-top-1.5 left-1/2 -translate-x-1/2" :
              position === 'bottom' ? "-bottom-1.5 left-1/2 -translate-x-1/2" : "";
  return <div className={`${base} ${pos} ${className || ''}`} />;
};

const Background = ({ gap = 20, color = "#e2e8f0" }) => (
  <div className="absolute inset-0 pointer-events-none opacity-50" 
       style={{ backgroundImage: `radial-gradient(${color} 1px, transparent 1px)`, backgroundSize: `${gap}px ${gap}px` }} />
);

const Controls = ({ onZoomIn, onZoomOut, onFitView, className }) => (
  <div className={`absolute bottom-4 left-4 flex flex-col gap-1 p-1 bg-white border border-slate-200 shadow-md rounded-md z-50 ${className}`}>
     <button onClick={onZoomIn} className="p-1 hover:bg-slate-50 text-slate-600"><ZoomIn size={16}/></button>
     <button onClick={onZoomOut} className="p-1 hover:bg-slate-50 text-slate-600"><ZoomOut size={16}/></button>
     <button onClick={onFitView} className="p-1 hover:bg-slate-50 text-slate-600"><Maximize2 size={16}/></button>
  </div>
);

// Simple cubic bezier generator for vertical tree
const getBezierPath = ({ sourceX, sourceY, targetX, targetY }) => {
  const midY = (sourceY + targetY) / 2;
  return [`M${sourceX},${sourceY} C${sourceX},${midY} ${targetX},${midY} ${targetX},${targetY}`];
};

// A lightweight renderer to mimic ReactFlow's basic functionality
const SimpleReactFlow = ({ nodes, edges, nodeTypes, edgeTypes, onNodeClick, children }) => {
  const [transform, setTransform] = useState({ x: 0, y: 0, k: 1 });
  const containerRef = useRef(null);
  const isDragging = useRef(false);
  const lastPos = useRef({ x: 0, y: 0 });

  // FIXED: Improved Centering Logic
  useEffect(() => {
    if (nodes.length > 0 && containerRef.current) {
        const xs = nodes.map(n => n.position.x);
        const ys = nodes.map(n => n.position.y);
        const minX = Math.min(...xs);
        const maxX = Math.max(...xs);
        const minY = Math.min(...ys);
        const maxY = Math.max(...ys);

        const w = containerRef.current.offsetWidth;
        const h = containerRef.current.offsetHeight;

        // Approx node dimensions
        const nodeWidth = 240; 
        const nodeHeight = 80;

        // Dimensions of the graph content
        const graphW = (maxX - minX) + nodeWidth; 
        const graphH = (maxY - minY) + nodeHeight;

        // Add padding
        const padding = 50;
        
        // Calculate scale to fit
        const scaleX = (w - padding * 2) / graphW;
        const scaleY = (h - padding * 2) / graphH;
        let scale = Math.min(scaleX, scaleY);
        
        // Clamp scale to reasonable limits
        scale = Math.min(Math.max(scale, 0.2), 1.2); 

        // Calculate center of the graph content in world coordinates
        const graphCenterX = minX + (graphW / 2) - (nodeWidth / 2); // Center relative to nodes
        const graphCenterY = minY + (graphH / 2) - (nodeHeight / 2);

        // Calculate translation to move graph center to viewport center
        // Formula: ViewportCenter - (ContentCenter * Scale)
        const x = (w / 2) - (graphCenterX * scale);
        const y = (h / 2) - (graphCenterY * scale);

        setTransform({ x, y, k: scale });
    }
  }, [nodes.length, nodes[0]?.id]); // Trigger on structure change

  const handleWheel = (e) => {
    if (e.ctrlKey || e.metaKey) {
       e.preventDefault();
       const zoomSensitivity = 0.001;
       const newScale = Math.min(Math.max(0.1, transform.k - e.deltaY * zoomSensitivity), 4);
       setTransform(p => ({ ...p, k: newScale }));
    } else {
        // Pan
        setTransform(p => ({ ...p, x: p.x - e.deltaX, y: p.y - e.deltaY }));
    }
  };

  const handleMouseDown = (e) => {
    if(e.target === containerRef.current || e.target.closest('.react-flow__background')) {
        isDragging.current = true;
        lastPos.current = { x: e.clientX, y: e.clientY };
    }
  };
  const handleMouseMove = (e) => {
    if(isDragging.current) {
        const dx = e.clientX - lastPos.current.x;
        const dy = e.clientY - lastPos.current.y;
        setTransform(p => ({ ...p, x: p.x + dx, y: p.y + dy }));
        lastPos.current = { x: e.clientX, y: e.clientY };
    }
  };
  const handleMouseUp = () => isDragging.current = false;
   
  return (
    <div 
        ref={containerRef} 
        className="w-full h-full overflow-hidden relative bg-slate-50 cursor-grab active:cursor-grabbing select-none"
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
    >
      <div 
        className="absolute top-0 left-0 w-full h-full origin-top-left transition-transform duration-300 ease-out"
        style={{ transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.k})` }}
      >
        {/* Render Edges (SVG Layer) */}
        <svg className="absolute top-0 left-0 overflow-visible w-1 h-1 pointer-events-none">
           {edges.map(edge => {
               const sourceNode = nodes.find(n => n.id === edge.source);
               const targetNode = nodes.find(n => n.id === edge.target);
               if(!sourceNode || !targetNode) return null;

               // Calculate approximate handle positions (Bottom of source, Top of target)
               const sx = sourceNode.position.x + 120; // 120 = half of approximate width (240)
               const sy = sourceNode.position.y + 60;  // 60 = approx height
               const tx = targetNode.position.x + 120;
               const ty = targetNode.position.y;

               const EdgeComponent = edgeTypes[edge.type] || edgeTypes.default;
               
               return (
                 <EdgeComponent 
                    key={edge.id}
                    id={edge.id}
                    sourceX={sx} sourceY={sy}
                    targetX={tx} targetY={ty}
                    data={edge.data}
                 />
               );
           })}
        </svg>

        {/* Render Nodes (HTML Layer) */}
        {nodes.map(node => {
            const NodeComponent = nodeTypes[node.type] || nodeTypes.default;
            return (
                <div 
                    key={node.id} 
                    className="absolute"
                    style={{ transform: `translate(${node.position.x}px, ${node.position.y}px)` }}
                    onClick={(e) => { e.stopPropagation(); onNodeClick(e, node); }}
                >
                    <NodeComponent data={node.data} />
                </div>
            );
        })}
      </div>

      {/* Children (Controls/Background) */}
      <div className="absolute inset-0 pointer-events-none react-flow__background">
         {children}
      </div>
      
      {/* Manual Controls Injection */}
      <Controls 
         className="pointer-events-auto"
         onZoomIn={() => setTransform(p => ({...p, k: Math.min(4, p.k + 0.2)}))}
         onZoomOut={() => setTransform(p => ({...p, k: Math.max(0.1, p.k - 0.2)}))}
         onFitView={() => setTransform({ x: 0, y: 0, k: 1 })}
      />
    </div>
  );
};
// --- END INTERNAL REPLACEMENT ---

// --- Configuration ---
const API_BASE_URL = "http://localhost:5000";

// --- API Helper ---
const apiCall = async (endpoint, method = 'GET', body = null, isFormData = false) => {
  const options = {
    method,
    headers: isFormData ? {} : { 'Content-Type': 'application/json' },
    credentials: 'include', // Crucial for session cookies
  };
  if (body) {
    options.body = isFormData ? body : JSON.stringify(body);
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, options);
  const data = await response.json();
  
  if (!response.ok) {
    throw new Error(data.error || 'API Request Failed');
  }
  return data;
};

// --- Components ---

const ConfirmationModal = ({ isOpen, title, message, onConfirm, onCancel, confirmText = "Confirm", isDangerous = false }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm px-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-white p-6 rounded-2xl shadow-2xl max-w-sm w-full border border-slate-100"
      >
        <div className="flex items-center gap-3 mb-4 text-slate-900">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isDangerous ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-600'}`}>
            <AlertTriangle size={20} />
          </div>
          <h3 className="text-lg font-bold">{title}</h3>
        </div>
        <p className="text-slate-500 mb-6 text-sm leading-relaxed">{message}</p>
        <div className="flex gap-3 justify-end">
          <button onClick={onCancel} className="px-4 py-2 text-slate-600 font-medium hover:bg-slate-50 rounded-lg transition-colors text-sm">Cancel</button>
          <button onClick={onConfirm} className={`px-4 py-2 text-white font-medium rounded-lg transition-colors text-sm shadow-lg shadow-blue-900/5 ${isDangerous ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'}`}>{confirmText}</button>
        </div>
      </motion.div>
    </div>
  );
};

// --- Color Palette for Organic Look (V1) ---
const VIBRANT_PALETTE = [
  { main: 'bg-indigo-600', text: 'text-white', border: 'border-indigo-600', line: 'border-indigo-300', light: 'bg-indigo-50 text-indigo-700' },
  { main: 'bg-rose-500', text: 'text-white', border: 'border-rose-500', line: 'border-rose-300', light: 'bg-rose-50 text-rose-700' },
  { main: 'bg-emerald-500', text: 'text-white', border: 'border-emerald-500', line: 'border-emerald-300', light: 'bg-emerald-50 text-emerald-700' },
  { main: 'bg-amber-500', text: 'text-white', border: 'border-amber-500', line: 'border-amber-300', light: 'bg-amber-50 text-amber-700' },
  { main: 'bg-cyan-500', text: 'text-white', border: 'border-cyan-500', line: 'border-cyan-300', light: 'bg-cyan-50 text-cyan-700' },
  { main: 'bg-fuchsia-500', text: 'text-white', border: 'border-fuchsia-500', line: 'border-fuchsia-300', light: 'bg-fuchsia-50 text-fuchsia-700' },
];

// --- V1: Custom Graphical Tree Node (Organic & Interactive) ---
const TreeNode = ({ node, depth = 0, index = 0, parentStyle = null }) => {
  if (!node) return null;

  // 1. Interactive State: Toggle visibility (Root expanded by default)
  const [expanded, setExpanded] = useState(depth === 0);
  const hasChildren = node.children && node.children.length > 0;

  // 2. Aesthetic Overhaul: Determine Colors
  let style;
  if (depth === 0) {
    // Root Node: Strong Dark Theme
    style = { main: 'bg-slate-900', text: 'text-white', border: 'border-slate-900', line: 'border-slate-400', light: 'bg-slate-100' };
  } else if (depth === 1) {
    // Main Branches: Assign distinct vibrant color based on index
    style = VIBRANT_PALETTE[index % VIBRANT_PALETTE.length];
  } else {
    // Leaves: Inherit parent's color theme
    style = parentStyle;
  }

  // Node Design: Rounded Pill, Shadow, Hover Effect
  const nodeAppearance = depth < 2 
    ? `${style.main} ${style.text} shadow-lg shadow-black/10 border-2 border-transparent` // Solid for Root/Branches
    : `bg-white ${style.light.split(' ')[1]} border-2 ${style.border} shadow-md`; // Outlined/Tinted for Leaves

  return (
    <div className="flex items-center">
      {/* The Node Itself */}
      <div className="flex flex-col items-center py-2 z-10">
        <motion.div 
          onClick={() => hasChildren && setExpanded(!expanded)}
          layout
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className={`
            relative px-6 py-3 rounded-full cursor-pointer transition-all duration-300
            font-bold text-sm whitespace-nowrap min-w-[100px] text-center
            ${nodeAppearance}
            ${hasChildren ? 'hover:scale-105 hover:shadow-xl' : 'cursor-default'}
          `}
        >
          {node.title}
          
          {/* Toggle Indicator Badge */}
          {hasChildren && (
            <span className={`
              absolute -right-2 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center 
              rounded-full text-[10px] bg-white border shadow-sm transition-transform duration-300
              ${expanded ? 'rotate-0' : '-rotate-90'}
            `}>
              {expanded ? <Minimize2 size={10} className="text-slate-500" /> : <Plus size={10} className="text-slate-500" />}
            </span>
          )}
        </motion.div>
      </div>

      {/* Children Container with Smooth Bezier-like Curves */}
      <AnimatePresence>
        {expanded && hasChildren && (
          <motion.div 
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="flex flex-col justify-center ml-12 relative"
          >
             {/* Organic Lines Logic: 
                We use a vertical "spine" line and individual curved horizontal connectors 
                to mimic a Bezier tree structure using pure CSS.
             */}
             <div className={`absolute left-0 top-4 bottom-4 w-px -translate-x-6 ${style.line} opacity-50`}></div>
             
             {node.children.map((child, i) => (
               <div key={i} className="flex items-center relative my-1">
                 {/* The Curve: Goes from vertical spine -> curves right -> hits child */}
                 <div className={`
                   absolute -left-6 w-6 h-full pointer-events-none
                   ${i === 0 ? 'top-[50%] h-[50%] border-t-2 rounded-tl-xl' : ''} 
                   ${i === node.children.length - 1 ? 'bottom-[50%] h-[50%] border-b-2 rounded-bl-xl' : ''}
                   ${i > 0 && i < node.children.length - 1 ? 'h-full' : ''}
                 `}>
                   {/* Horizontal connector for middle nodes */}
                   {(i > 0 && i < node.children.length - 1) && (
                      <div className={`absolute top-1/2 left-0 w-6 h-px ${style.main.replace('bg-', 'bg-')}`}></div>
                   )}
                 </div>

                 {/* Simple Connector Line ensuring connection */}
                 <div className={`w-8 h-0.5 rounded-full ${style.line.replace('border-', 'bg-')} -ml-6 mr-2 opacity-50`}></div>
                 
                 <TreeNode node={child} depth={depth + 1} index={i} parentStyle={style} />
               </div>
             ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// ==================================================================================
// --- START: FRIEND'S V2 MIND MAP IMPLEMENTATION (Simulated React Flow) ---
// ==================================================================================

// V2 Component 1: Custom Edge
const MindMapEdge = ({
    sourceX,
    sourceY,
    targetX,
    targetY,
    data,
  }) => {
    const [path] = getBezierPath({
      sourceX,
      sourceY,
      targetX,
      targetY,
    });
  
    // Using simple path since friend's animation relied on data props 
    // that might not trigger without full flow context.
    // Keeping simple stroke for robustness.
    return (
      <motion.path
        d={path}
        fill="none"
        stroke="#6366f1"
        strokeWidth={2}
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{
          duration: 0.9,
          ease: "easeInOut",
        }}
      />
    );
};

// V2 Component 2: Custom Node
function MindMapNode({ data }) {
    return (
      <motion.div
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{
          type: "spring",
          stiffness: 75,
          damping: 22,
          mass: 1,
        }}
        className={`relative px-4 py-3 rounded-2xl 
          bg-gradient-to-br ${data.gradient}
          text-white shadow-xl shadow-blue-600/25
          text-sm font-semibold w-[240px] border border-white/20`}
      >
        {/* TOP HANDLE */}
        <Handle type="target" position={Position.Top} className="!bg-white/50" />
  
        {/* LABEL */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="text-center break-words whitespace-normal"
        >
          {data.label}
        </motion.div>
  
        {/* POINTS */}
        {data.points && (
          <motion.ul
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.55 }}
            className="mt-2 text-xs text-white/90 list-disc list-inside space-y-1"
          >
            {data.points.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </motion.ul>
        )}
  
        {/* ENLARGED CHILD INDICATOR */}
        {data.hasChildren && (
          <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 z-10">
            <div className="w-4 h-4 rounded-full bg-white shadow-md ring-4 ring-blue-400/40 flex items-center justify-center">
                <div className="w-1.5 h-1.5 bg-blue-600 rounded-full"></div>
            </div>
          </div>
        )}
  
        {/* BOTTOM HANDLE */}
        <Handle type="source" position={Position.Bottom} className="!bg-white/50" />
      </motion.div>
    );
}

// V2 Configuration
const nodeTypes = { mindmap: MindMapNode };
const edgeTypes = { mindmap: MindMapEdge };
const GRADIENTS = [
    "from-blue-500 to-indigo-600",
    "from-purple-500 to-pink-500",
    "from-emerald-500 to-teal-500",
    "from-amber-500 to-orange-500",
    "from-rose-500 to-red-500",
];

// V2 Component 3: Main Flow Container
const MindMapFlowV2 = ({ data, onClose }) => {
    const [expanded, setExpanded] = useState(new Set());
    const [isFullscreen, setIsFullscreen] = useState(false);
    const renderedEdgesRef = useRef(new Set());
  
    const LEVEL_GAP_Y = isFullscreen ? 240 : 170;
    const SIBLING_GAP_X = isFullscreen ? 380 : 300;
  
    const toggleNode = (id) => {
      setExpanded((prev) => {
        const next = new Set(prev);
        next.has(id) ? next.delete(id) : next.add(id);
        return next;
      });
    };
  
    // Recursively build graph
    const buildGraph = (node, depth = 0, x = 0, nodes = [], edges = []) => {
      if (!node) return { nodes, edges };

      // Ensure ID exists
      const nodeId = node.id || `node-${depth}-${x}`;

      nodes.push({
        id: nodeId,
        type: "mindmap",
        position: { x, y: depth * LEVEL_GAP_Y },
        data: {
          label: node.label || node.title, // Support both V1 and V2 data keys
          points: node.points || null,
          gradient: GRADIENTS[depth % GRADIENTS.length],
          hasChildren: !!node.children?.length,
        },
      });
  
      if (!node.children || !expanded.has(nodeId)) {
        return { nodes, edges };
      }
  
      const totalWidth = (node.children.length - 1) * SIBLING_GAP_X;
      const startX = x - totalWidth / 2;
  
      node.children.forEach((child, index) => {
        const childId = child.id || `node-${depth+1}-${startX + index * SIBLING_GAP_X}`;
        const edgeId = `${nodeId}-${childId}`;
        const isNew = !renderedEdgesRef.current.has(edgeId);
        renderedEdgesRef.current.add(edgeId);
  
        edges.push({
          id: edgeId,
          source: nodeId,
          target: childId,
          type: "mindmap",
          data: { animate: isNew },
        });
  
        buildGraph(child, depth + 1, startX + index * SIBLING_GAP_X, nodes, edges);
      });
  
      return { nodes, edges };
    };
  
    const { nodes, edges } = useMemo(() => {
      // Clean previous edges ref when data changes deeply
      if(data?.id !== renderedEdgesRef.current.lastRoot) {
          renderedEdgesRef.current.clear();
          renderedEdgesRef.current.lastRoot = data?.id;
      }
      return buildGraph(data);
    }, [data, expanded, isFullscreen]);
  
    return (
      <div className={`bg-slate-50 w-full h-full relative`}>
        {/* Internal Toolbar for V2 */}
        <div className="absolute top-4 left-4 z-10 flex gap-2 pointer-events-none">
           <div className="text-xs bg-white/90 px-3 py-1.5 rounded-lg shadow backdrop-blur border border-slate-200 text-slate-600 font-medium">
             Click nodes to expand
           </div>
        </div>
  
        <SimpleReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodeClick={(_, n) => toggleNode(n.id)}
        >
          <Background gap={20} color="#94a3b8" />
        </SimpleReactFlow>
      </div>
    );
};

// ==================================================================================
// --- END FRIEND'S V2 IMPLEMENTATION ---
// ==================================================================================

// 3. Combined Mind Map Viewer (V1 & V2)
const MindMapViewer = ({ onCollapse, isExpanded, onToggleExpand, onClose, data, version, setVersion }) => {
  const [scale, setScale] = useState(1);
  // Using lifted state passed via props
  const containerRef = useRef(null);

  const handleZoomIn = () => setScale(prev => Math.min(prev + 0.1, 2));
  const handleZoomOut = () => setScale(prev => Math.max(prev - 0.1, 0.2)); 
  const handleReset = () => setScale(1);

  const renderContent = () => {
    if (!data) return <div className="p-8 text-slate-500 text-center flex flex-col items-center justify-center h-full"><Loader2 className="animate-spin mb-2" />Generating Mind Map...</div>;
    
    if (typeof data === 'string') {
        const lines = data.split('\n').filter(line => line.trim() !== '');
        return (
             <div className="p-8 flex flex-col gap-2">
                <div className="p-2 bg-yellow-50 text-yellow-700 border border-yellow-200 rounded mb-4 text-sm">Note: Text mode detected. Re-upload for graphical view.</div>
                {lines.map((line, i) => <div key={i} className="bg-slate-50 p-2 rounded border border-slate-100">{line}</div>)}
            </div>
        )
    }

    // --- RENDER V2 (Friend's Code - Now works natively!) ---
    if (version === 'v2') {
        return <MindMapFlowV2 data={data} onClose={onClose} />;
    }

    // --- RENDER V1 (Original Code) ---
    return (
        <div 
          className="p-32 min-w-full min-h-full flex items-center justify-start origin-left transition-transform duration-300 ease-out"
          style={{ transform: `scale(${scale})` }}
        >
            <TreeNode node={data} />
        </div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className={`h-full bg-slate-50 relative transition-all duration-300 overflow-hidden ${isExpanded ? 'fixed inset-0 z-50 p-4' : 'p-0'}`}
    >
      <div className={`w-full h-full bg-white ${!isExpanded ? '' : 'rounded-2xl shadow-2xl border border-slate-200'} relative flex flex-col overflow-hidden`}>
        
        {/* Header */}
        <div className="flex justify-between items-center px-6 h-16 border-b border-slate-100 bg-white/90 backdrop-blur-sm shrink-0 z-30">
           <div className="flex items-center gap-3 text-slate-800 font-bold">
              <div className="p-2 bg-indigo-100 text-indigo-600 rounded-lg"><Network size={20} /></div>
              <span>Mind Map</span>
              
              {/* VERSION TOGGLE PILL */}
              <div className="flex items-center bg-slate-100 rounded-lg p-1 ml-4 border border-slate-200">
                 <button 
                    onClick={() => setVersion('v1')}
                    className={`px-3 py-1 rounded-md text-xs font-bold transition-all flex items-center gap-1 ${version === 'v1' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                 >
                    <Layers size={12} /> V1
                 </button>
                 <button 
                    onClick={() => setVersion('v2')}
                    className={`px-3 py-1 rounded-md text-xs font-bold transition-all flex items-center gap-1 ${version === 'v2' ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                 >
                    <MousePointer2 size={12} /> V2
                 </button>
              </div>
           </div>
           
           {/* V1 Controls (Only show if V1 is active) */}
           {version === 'v1' && (
               <div className="flex items-center gap-2 bg-slate-100/80 rounded-lg p-1.5 mx-4 border border-slate-200">
                  <button onClick={handleZoomOut} className="p-1.5 hover:bg-white rounded-md text-slate-600 transition-all shadow-sm"><ZoomOut size={16} /></button>
                  <span className="text-xs font-mono w-10 text-center text-slate-500">{Math.round(scale * 100)}%</span>
                  <button onClick={handleZoomIn} className="p-1.5 hover:bg-white rounded-md text-slate-600 transition-all shadow-sm"><ZoomIn size={16} /></button>
                  <div className="w-px h-4 bg-slate-300 mx-1"></div>
                  <button onClick={handleReset} className="p-1.5 hover:bg-white rounded-md text-slate-600 transition-all shadow-sm" title="Reset View"><RefreshCw size={14} /></button>
               </div>
           )}

           <div className="flex items-center gap-2">
              <button onClick={onToggleExpand} className="p-2 hover:bg-slate-100 rounded-lg text-slate-500 transition-colors">
                {isExpanded ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
              </button>
              {!isExpanded && (
                <button onClick={onCollapse} className="p-2 hover:bg-slate-100 rounded-lg text-slate-500 transition-colors">
                  <PanelRightClose size={18} />
                </button>
              )}
              <button onClick={onClose} className="p-2 hover:bg-red-50 text-slate-400 hover:text-red-500 rounded-lg transition-colors">
                <X size={18} />
              </button>
           </div>
        </div>

        {/* Content */}
        <div 
          className={`flex-1 overflow-auto bg-slate-50/50 relative ${version === 'v1' ? 'custom-scrollbar cursor-grab active:cursor-grabbing' : ''}`}
          ref={containerRef}
        >
           {/* Dot Pattern Background (V1 Only, V2 has its own) */}
           {version === 'v1' && (
               <div className="absolute inset-0 pointer-events-none opacity-[0.03]" 
                    style={{ backgroundImage: 'radial-gradient(#000 1px, transparent 1px)', backgroundSize: '24px 24px' }}>
               </div>
           )}
           
           {renderContent()}
        </div>
      </div>
    </motion.div>
  );
};

// 1. Landing Page
const LandingPage = ({ onGetStarted, onLogin }) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  
  const scrollToSection = (id) => {
    setIsMobileMenuOpen(false);
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans selection:bg-blue-100">
      {/* Navigation */}
      <nav className="fixed top-0 w-full bg-white/80 backdrop-blur-md z-50 border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => scrollToSection('home')}>
            <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-purple-600 rounded-lg flex items-center justify-center text-white font-bold text-lg shadow-lg shadow-blue-600/30">
              <Brain size={18} />
            </div>
            <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">InSightPDF</span>
          </div>
          
          <div className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600">
            <button onClick={() => scrollToSection('home')} className="hover:text-blue-600 transition-colors">Home</button>
            <button onClick={() => scrollToSection('features')} className="hover:text-blue-600 transition-colors">Features</button>
            <button onClick={() => scrollToSection('about')} className="hover:text-blue-600 transition-colors">About Us</button>
          </div>

          <div className="hidden md:flex items-center gap-4">
            <button 
              onClick={onGetStarted}
              className="bg-gradient-to-r from-blue-600 to-purple-600 text-white px-5 py-2.5 rounded-full font-medium hover:from-blue-700 hover:to-purple-700 transition-all shadow-lg shadow-blue-600/20 hover:shadow-xl"
            >
              Get Started
            </button>
          </div>

          <div className="md:hidden flex items-center">
            <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="text-slate-600 p-2">
              {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="md:hidden bg-white border-b border-slate-100 overflow-hidden"
            >
              <div className="px-6 py-4 flex flex-col gap-4 text-sm font-medium text-slate-600">
                <button onClick={() => scrollToSection('home')} className="text-left py-2 hover:text-blue-600">Home</button>
                <button onClick={() => scrollToSection('features')} className="text-left py-2 hover:text-blue-600">Features</button>
                <button onClick={() => scrollToSection('about')} className="text-left py-2 hover:text-blue-600">About Us</button>
                <button 
                  onClick={() => { setIsMobileMenuOpen(false); onGetStarted(); }}
                  className="bg-blue-600 text-white py-3 rounded-xl font-bold text-center mt-2"
                >
                  Get Started
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      {/* Hero Section */}
      <main id="home" className="pt-32 pb-20 px-6 max-w-7xl mx-auto">
        <div className="text-center max-w-4xl mx-auto mb-16">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-blue-50 to-purple-50 text-blue-700 text-sm font-semibold mb-6 border border-blue-100"
          >
            <Zap size={14} className="fill-blue-600" />
            <span>AI-Powered Document Understanding</span>
          </motion.div>
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-4xl sm:text-5xl md:text-7xl font-bold tracking-tight text-slate-900 mb-8 leading-[1.1]"
          >
            Understand your PDFs <br/>
            <span className="bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">with AI InSights.</span>
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-lg md:text-xl text-slate-500 mb-10 max-w-2xl mx-auto leading-relaxed"
          >
            InSightPDF brings your PDFs to life. Summarize reports, extract key information, and have conversations with your documents using advanced AI.
          </motion.p>
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-4"
          >
            <button 
              onClick={onLogin}
              className="group h-14 px-8 rounded-full bg-gradient-to-r from-blue-600 to-purple-600 text-white font-semibold text-lg hover:from-blue-700 hover:to-purple-700 transition-all shadow-xl shadow-blue-600/20 flex items-center gap-2 w-full sm:w-auto justify-center"
            >
              Try InSightPDF
              <ChevronRight className="group-hover:translate-x-1 transition-transform" />
            </button>
          </motion.div>
        </div>

        {/* Mock Interface Preview */}
        <motion.div 
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="relative mx-auto max-w-5xl rounded-2xl border border-slate-200 shadow-2xl shadow-blue-900/10 overflow-hidden bg-slate-50 aspect-video flex"
        >
          <div className="w-64 bg-white border-r border-slate-200 p-4 hidden md:flex flex-col gap-4">
             <div className="h-8 w-32 bg-gradient-to-r from-blue-100 to-purple-100 rounded-md animate-pulse"></div>
             <div className="space-y-2 mt-4">
               {[1,2,3].map(i => <div key={i} className="h-10 w-full bg-gradient-to-r from-blue-50/50 to-purple-50/50 rounded-lg"></div>)}
             </div>
          </div>
          <div className="flex-1 flex">
             <div className="flex-1 border-r border-slate-100 p-8 hidden sm:flex flex-col items-center justify-center bg-gradient-to-br from-blue-50/30 to-purple-50/30">
                <div className="w-32 h-40 bg-white shadow-lg rounded-lg mb-6 overflow-hidden border border-slate-200">
                  <div className="h-6 bg-gradient-to-r from-blue-600 to-purple-600"></div>
                  <div className="p-4">
                    <div className="space-y-2">
                      <div className="h-3 bg-slate-200 rounded w-full"></div>
                      <div className="h-3 bg-slate-200 rounded w-4/5"></div>
                      <div className="h-3 bg-slate-200 rounded w-3/4"></div>
                    </div>
                    <div className="mt-4 flex items-center gap-2">
                      <FileText size={16} className="text-blue-600" />
                      <span className="text-xs text-slate-500">document.pdf</span>
                    </div>
                  </div>
                </div>
                <p className="text-sm text-slate-500 text-center">Upload your PDF to get started</p>
             </div>
             <div className="w-full sm:w-96 bg-white p-6 flex flex-col">
                <div className="flex-1 space-y-4">
                  <div className="p-3 bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg rounded-tl-none text-sm text-slate-600 w-3/4 border border-blue-100">
                    Hello! I've analyzed your document. I can summarize it, answer questions, or create a mind map for you.
                  </div>
                  <div className="p-3 bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg rounded-br-none text-sm text-white w-2/3 self-end ml-auto">
                    Summarize this document
                  </div>
                  <div className="mt-4 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                    <div className="text-xs font-medium text-slate-500 mb-1">Document Summary Preview:</div>
                    <div className="text-sm text-slate-700">
                      <div className="h-3 bg-slate-200 rounded w-full mb-1"></div>
                      <div className="h-3 bg-slate-200 rounded w-5/6 mb-1"></div>
                      <div className="h-3 bg-slate-200 rounded w-4/5"></div>
                    </div>
                  </div>
                </div>
                <div className="mt-4 flex items-center gap-2">
                  <div className="flex-1 h-12 bg-slate-100 rounded-full px-4 flex items-center text-slate-400 text-sm">
                    Ask about your document...
                  </div>
                  <div className="w-12 h-12 bg-gradient-to-r from-blue-600 to-purple-600 rounded-full flex items-center justify-center text-white">
                    <Send size={18} />
                  </div>
                </div>
             </div>
          </div>
        </motion.div>
      </main>

      {/* Features & About Sections */}
      <section id="features" className="py-20 px-6 bg-slate-50">
        <div className="max-w-7xl mx-auto text-center">
          <h2 className="text-3xl font-bold text-slate-900 mb-16">Powerful Features</h2>
          <div className="grid md:grid-cols-3 gap-8 text-left">
            {[
              {icon: Sparkles, title: "Instant Summaries", text: "Get concise, accurate summaries of lengthy reports, papers, and contracts in seconds.", color: "purple"},
              {icon: Lightbulb, title: "Mind Mapping", text: "Visualize complex information with automatically generated hierarchical mind maps.", color: "emerald"},
              {icon: MessageSquare, title: "Interactive Q&A", text: "Chat with your PDF as if you were talking to an expert who has memorized every page.", color: "blue"},
            ].map((f, i) => (
              <div key={i} className="bg-white p-8 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-all">
                <div className={`w-12 h-12 bg-${f.color}-50 text-${f.color}-600 rounded-xl flex items-center justify-center mb-6`}>
                  <f.icon size={24} />
                </div>
                <h3 className="text-xl font-bold text-slate-900 mb-3">{f.title}</h3>
                <p className="text-slate-500 leading-relaxed">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="about" className="py-20 px-6 bg-white border-t border-slate-100">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center gap-16">
          <div className="flex-1">
            <h2 className="text-3xl font-bold text-slate-900 mb-6">About InSightPDF</h2>
            <p className="text-slate-500 text-lg leading-relaxed mb-6">We are a team of researchers and engineers passionate about making knowledge accessible.</p>
            <div className="flex gap-6">
              {[ {icon: Shield, t: "Secure Data"}, {icon: Clock, t: "Real-time AI"}, {icon: Globe, t: "Global Access"} ].map((item,i) => (
                <div key={i} className="flex items-center gap-2 text-slate-700 font-medium">
                  <item.icon size={20} className="text-blue-600" /> <span>{item.t}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="flex-1 flex justify-center">
            <div className="relative w-full max-w-md aspect-square bg-gradient-to-br from-blue-600 to-purple-600 rounded-3xl p-1 shadow-2xl rotate-3 hover:rotate-0 transition-all duration-500">
              <div className="w-full h-full bg-white rounded-[20px] flex items-center justify-center flex-col gap-4 p-8 text-center">
                 <Brain size={64} className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-purple-600 fill-blue-100" />
                 <h3 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">Our Mission</h3>
                 <p className="text-slate-500">To empower everyone to understand complex documents instantly.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="bg-slate-50 py-12 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-6 text-center text-slate-400 text-sm">
          &copy; 2026 InSightPDF. All rights reserved.
        </div>
      </footer>
    </div>
  );
};

// Typewriter Component
const TypewriterAuth = ({ texts }) => {
  const [index, setIndex] = useState(0);
  const [subIndex, setSubIndex] = useState(0);
  const [reverse, setReverse] = useState(false);

  useEffect(() => {
    if (subIndex === texts[index].length + 1 && !reverse) {
      setTimeout(() => setReverse(true), 1500);
      return;
    }
    if (subIndex === 0 && reverse) {
      setReverse(false);
      setIndex((prev) => (prev + 1) % texts.length);
      return;
    }
    const timeout = setTimeout(() => {
      setSubIndex((prev) => prev + (reverse ? -1 : 1));
    }, reverse ? 30 : 60);
    return () => clearTimeout(timeout);
  }, [subIndex, index, reverse, texts]);

  return (
    <div className="text-3xl md:text-5xl font-bold text-white min-h-[120px]">
      {texts[index].substring(0, subIndex)}
      <span className="text-blue-200 animate-pulse ml-1">|</span>
    </div>
  );
};

// 2. Auth Page
const AuthPage = ({ type = "login", onSwitch, onSuccess, onBack }) => {
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [toast, setToast] = useState({ show: false, message: '' });
  const [formData, setFormData] = useState({ name: "", email: "", password: "" });

  useEffect(() => {
    setFormData({ name: "", email: "", password: "" });
    setShowPassword(false);
    setToast({ show: false, message: '' });
  }, [type]);

  const handleChange = (e) => setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
        const endpoint = type === 'login' ? '/auth/login' : '/auth/signup';
        const result = await apiCall(endpoint, 'POST', formData);
        
        setToast({ show: true, message: type === 'login' ? 'Login Successful!' : 'Account Created Successfully!' });
        
        setTimeout(() => {
          onSuccess(result);
        }, 1000);
    } catch (error) {
        setToast({ show: true, message: error.message || "Authentication failed" });
        // Hide error toast after 3 seconds
        setTimeout(() => setToast({ show: false, message: '' }), 3000);
    } finally {
        setLoading(false);
    }
  };

  return (
    <div className="flex h-screen bg-white overflow-hidden relative">
      <AnimatePresence mode="wait">
        <motion.div
          key={type}
          initial={{ x: type === "login" ? "150%" : "-150%" }}
          animate={{ x: 0 }}
          exit={{ x: type === "login" ? "150%" : "-150%" }}
          transition={{ type: "spring", damping: 25, stiffness: 120 }}
          className={`absolute top-0 h-full ${type === "login" ? "right-0" : "left-0"} w-full md:w-[40%] bg-white shadow-2xl z-20 border-x border-slate-100 overflow-y-auto`}
        >
          <div className="min-h-full flex flex-col justify-center px-6 md:px-10 relative py-10">
            <AnimatePresence>
              {toast.show && (
                <motion.div 
                  initial={{ opacity: 0, y: -20, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -20, scale: 0.9 }}
                  className={`absolute top-10 left-0 right-0 mx-auto w-max z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg font-medium ${toast.message.includes('failed') || toast.message.includes('Error') ? 'bg-red-500 text-white' : 'bg-green-500 text-white'}`}
                >
                    {toast.message.includes('failed') ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}<span>{toast.message}</span>
                </motion.div>
              )}
            </AnimatePresence>

            <div onClick={onBack} className="mb-8 cursor-pointer">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-purple-600 rounded-lg flex items-center justify-center text-white shadow-lg"><Brain size={18} /></div>
                <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">InSightPDF</span>
              </div>
            </div>

            <h2 className="text-3xl font-bold text-slate-900 mb-2">{type === "login" ? "Welcome Back" : "Create Account"}</h2>
            <p className="text-slate-500 text-sm mb-6 leading-relaxed">{type === "login" ? "Enter your credentials to access your docs." : "Join InSightPDF and start chatting with documents."}</p>

            <form onSubmit={handleSubmit} className="space-y-4">
              {type === "signup" && (
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5 ml-1">Full Name</label>
                  <input name="name" value={formData.name} onChange={handleChange} required placeholder="Name" className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 transition-all"/>
                </div>
              )}
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5 ml-1">Email Address</label>
                <input name="email" type="email" value={formData.email} onChange={handleChange} required placeholder="name@email.com" className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 transition-all"/>
              </div>
              <div className="relative">
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5 ml-1">Password</label>
                <input name="password" type={showPassword ? "text" : "password"} value={formData.password} onChange={handleChange} required placeholder="••••••••" className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 pr-12 outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 transition-all"/>
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-9 transform -translate-y-1/2 pt-6 text-slate-400 hover:text-slate-600 transition-colors">{showPassword ? "Hide" : "Show"}</button>
              </div>
              <button type="submit" disabled={loading} className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white py-3.5 rounded-xl font-bold transition-all mt-4 shadow-xl shadow-blue-600/20 flex items-center justify-center gap-2">
                {loading ? <Loader2 className="animate-spin" size={20} /> : type === "login" ? "Login" : "Create Account"}
              </button>
            </form>

            <p className="text-sm text-slate-500 text-center mt-6">{type === "login" ? "Don't have an account?" : "Already have an account?"} <button onClick={onSwitch} className="ml-2 text-blue-600 font-bold hover:text-blue-700">{type === "login" ? "Sign Up" : "Login"}</button></p>
          </div>
        </motion.div>
      </AnimatePresence>

      <div className={`hidden md:flex absolute top-0 h-full w-[60%] bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 items-center justify-center text-center transition-all duration-700 ease-in-out z-10 ${type === "login" ? "left-0" : "left-[40%]"}`}>
        <div className="max-w-xl text-center">
          <div className="w-20 h-20 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-10 border border-white/30 shadow-2xl"><Sparkles size={40} className="text-white animate-pulse" /></div>
          <TypewriterAuth texts={[
            "Welcome!",
            "Summarize PDFs in seconds.",
            "Create mind maps instantly.",
            "Ask questions directly to your documents.",
            "Generate structured insights instantly.",
            "Bring your research to life with AI."
          ]} />
          <p className="text-blue-100 mt-8 text-lg max-w-md mx-auto leading-relaxed font-light opacity-90">Experience the next generation of document interaction. Powered by advanced AI to save you hours of reading.</p>
        </div>
      </div>
    </div>
  );
};

// 4. Enhanced Document Viewer
const DocumentViewer = ({ fileObj, fileId, onExpand }) => {
  const [zoom, setZoom] = useState(1);
  const [fileUrl, setFileUrl] = useState(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const containerRef = useRef(null);

useEffect(() => {
  // CASE 1: New upload
  if (fileObj instanceof File || fileObj instanceof Blob) {
    const url = URL.createObjectURL(fileObj) + "#toolbar=0&navpanes=0&scrollbar=0";
    setFileUrl(url);

    return () => URL.revokeObjectURL(url);
  }

  // CASE 2: After refresh → fetch from backend
  if (!fileObj && fileId) {
    const url = `http://localhost:5000/pdf/file/${fileId}`;
    setFileUrl(url);
  }
}, [fileObj, fileId]);

  const toggleExpand = () => {
    const newState = !isExpanded;
    setIsExpanded(newState);
    if(onExpand) onExpand(newState);
  };

  // Enable Trackpad Zoom
  useEffect(() => {
    const handleWheel = (e) => {
      if (e.ctrlKey) {
        e.preventDefault();
        const delta = e.deltaY * -0.005;
        setZoom(prev => Math.min(Math.max(prev + delta, 0.5), 4));
      }
    };
    const container = containerRef.current;
    if (container) container.addEventListener('wheel', handleWheel, { passive: false });
    return () => container && container.removeEventListener('wheel', handleWheel);
  }, []);

  return (
    <motion.div 
      className={`h-full flex flex-col relative overflow-hidden transition-all duration-300 ${isExpanded ? 'fixed inset-0 z-50 bg-slate-100 p-4' : ''}`}
    >
      <div className={`flex flex-col h-full w-full bg-white ${isExpanded ? 'rounded-xl shadow-2xl overflow-hidden' : ''}`}>
        
        {/* Toolbar - Removed Original/Text Buttons */}
        <div className="h-14 border-b border-slate-200 bg-white flex items-center justify-between px-4 shadow-sm z-10 shrink-0">
          <div className="flex items-center font-semibold text-slate-700">
            <FileText size={18} className="text-blue-600 mr-2" />
            Original PDF
          </div>
          <div className="flex items-center gap-2">
              <button onClick={toggleExpand} className="p-1.5 hover:bg-slate-100 rounded text-slate-500 hover:text-blue-600" title={isExpanded ? "Minimize" : "Fullscreen"}>
                {isExpanded ? <Minimize2 size={18} /> : <Maximize2 size={18}/>}
              </button>
          </div>
        </div>

        {/* Content - No Padding on Container to remove gaps */}
        <div ref={containerRef} className="flex-1 overflow-auto bg-slate-50 relative flex justify-center">
          {fileUrl ? (
            <div 
              style={{ 
                width: `${(isExpanded ? 90 : 100) * zoom}%`,
                minHeight: '100%',
                transition: 'width 0.1s ease-out'
              }}
              className="shadow-lg"
            >
              <iframe src={fileUrl} className="w-full h-full border-none block" title="PDF Preview" />
            </div>
          ) : <div className="flex items-center justify-center h-full text-slate-400 flex-col gap-2">
                <FileText size={40} className="opacity-20" />
                <p>PDF Preview Unavailable</p>
                <p className="text-xs opacity-60">Upload a new file to preview content.</p>
              </div>}
        </div>
      </div>
    </motion.div>
  );
};

// 5. Chat Interface (Fixed Scroll Logic)
const ChatInterface = ({ messages, onSend, isTyping, onShowMindMap, showHeader = true, initialScrollPosition, saveScrollPosition }) => {
  const [input, setInput] = useState('');
  const localScrollRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const prevMessagesLength = useRef(messages.length);

  // Restore scroll position ONCE on mount
  useEffect(() => {
    if (scrollContainerRef.current && initialScrollPosition !== undefined) {
      scrollContainerRef.current.scrollTop = initialScrollPosition;
    }
  }, []); 

  // Save scroll position on unmount
  useEffect(() => {
    const container = scrollContainerRef.current;
    return () => {
      if (container && saveScrollPosition) {
        saveScrollPosition(container.scrollTop);
      }
    };
  }, []);

  // Auto-scroll ONLY on new messages
  useLayoutEffect(() => {
    if (messages.length > prevMessagesLength.current) {
        localScrollRef.current?.scrollIntoView({ behavior: 'smooth' });
        prevMessagesLength.current = messages.length;
    }
  }, [messages, isTyping]);

  return (
    <div className="h-full flex flex-col bg-white">
      {showHeader && (
        <div className="h-14 border-b border-slate-100 flex items-center justify-between px-4 shrink-0">
           <div className="flex items-center gap-2">
              <MessageSquare size={18} className="text-blue-600" />
              <span className="font-semibold text-slate-700">Chat Assistant</span>
           </div>
           {onShowMindMap && (
             <button onClick={onShowMindMap} className="flex items-center gap-2 px-3 py-1.5 bg-purple-50 text-purple-700 hover:bg-purple-100 rounded-full text-xs font-semibold transition-colors border border-purple-100">
               <Network size={14} />
               <span>Mind Map</span>
             </button>
           )}
        </div>
      )}

      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto p-4 space-y-6">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center p-8 opacity-60">
             <div className="w-16 h-16 bg-blue-50 rounded-2xl flex items-center justify-center mb-4 text-blue-600"><MessageSquare size={32} /></div>
             <h3 className="text-lg font-bold text-slate-800">Ask questions about your PDF</h3>
             <p className="text-slate-500 text-sm max-w-xs mt-2">DocMind has analyzed the content.</p>
          </div>
        )}
        
        {messages.map((msg, idx) => (
          <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] p-4 rounded-2xl text-sm leading-relaxed shadow-sm ${msg.role === 'user' ? 'bg-blue-600 text-white rounded-br-none' : 'bg-slate-100 text-slate-800 rounded-tl-none border border-slate-200'}`}>
              <div style={{whiteSpace: 'pre-wrap'}}>{msg.text}</div>
            </div>
          </div>
        ))}

        {isTyping && (
          <div className="flex justify-start">
            <div className="bg-slate-100 p-4 rounded-2xl rounded-tl-none border border-slate-200 flex gap-2 items-center">
              <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce"></span>
              <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce delay-100"></span>
              <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce delay-200"></span>
            </div>
          </div>
        )}
        <div ref={localScrollRef} />
      </div>

      <div className="p-4 border-t border-slate-100 bg-white">
        <div className="relative flex items-center gap-2">
          <input 
            type="text" 
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (onSend(input), setInput(''))}
            placeholder="Ask a question..."
            className="w-full pl-5 pr-14 py-4 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-slate-800 transition-all shadow-sm"
          />
          <button onClick={() => { onSend(input); setInput(''); }} disabled={!input.trim() || isTyping} className="absolute right-2 p-2 bg-white text-blue-600 hover:bg-blue-50 rounded-lg transition-colors disabled:opacity-50">
            <Send size={20} />
          </button>
        </div>
      </div>
    </div>
  );
};

// --- Main App Container ---

export default function App() {
  const [view, setView] = useState('landing'); 
  const [authType, setAuthType] = useState('login');
  const [user, setUser] = useState(null);
  const [isMobile, setIsMobile] = useState(false);
  
  // Dashboard State
  const [files, setFiles] = useState([]);
  const [activeFileId, setActiveFileId] = useState(null);
  const [messages, setMessages] = useState({});
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [aiTyping, setAiTyping] = useState(false);
  const [mindMapData, setMindMapData] = useState({}); // Stores mind map data per document
  
  // Ref for persisting scroll position across re-renders
  const chatScrollRef = useRef(0);
  
  // Layout State
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [layoutMode, setLayoutMode] = useState('standard');
  const [leftPanelContent, setLeftPanelContent] = useState('chat');
  const [isPdfExpanded, setIsPdfExpanded] = useState(false);
  const [isMindMapExpanded, setIsMindMapExpanded] = useState(false); 
  const [rightPanelCollapsed, setRightPanelCollapsed] = useState(false); 
  
  // Lifted state for persistence
  const [mindMapVersion, setMindMapVersion] = useState('v1');

  // Modal States
  const [fileToDelete, setFileToDelete] = useState(null);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const loadChatHistory = async (fileId) => {
  try {
    const res = await apiCall(`/chat/history/${fileId}`);
    
    setMessages(prev => ({
      ...prev,
      [fileId]: res.messages || []
    }));
  } catch (error) {
    console.error("Failed to load chat history:", error);
  }
};

useEffect(() => {
  if (activeFileId) {
    loadChatHistory(activeFileId);
  }
}, [activeFileId]);
  // Auth Check on Mount
  useEffect(() => {
    const checkSession = async () => {
        try {
            const res = await apiCall('/auth/me');
            setUser(res);
            setView('dashboard');
            fetchDocuments();
        } catch (e) {
            // Not logged in, stay on landing
        }
    };
    checkSession();
  }, []);

  // Fetch Documents
  const fetchDocuments = async () => {
      try {
          const docs = await apiCall('/pdf/pdfs');
          // Map backend format to frontend format
                console.log("BACKEND DOCS:", docs);  // 👈 ADD THIS

          const formattedFiles = docs.map(d => ({
              id: d.id,
              name: d.filename,
              status: d.status,
              timestamp: 'Recently', // Backend doesn't send timestamp yet
              fileObj: null // We don't have the blob on reload
          }));
              console.log("FORMATTED FILES:", formattedFiles); // 👈 ADD THIS

          setFiles(formattedFiles);
          if (formattedFiles.length > 0) {
   const firstId = formattedFiles[0].id;
  setActiveFileId(firstId);
}
      } catch (e) {
          console.error("Failed to fetch docs", e);
      }
  };

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (mobile) setIsSidebarOpen(false); 
    };
    handleResize(); 
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleAuth = (userData) => { 
      setUser(userData); 
      setView('dashboard'); 
      fetchDocuments();
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    setIsUploading(true);
    setUploadProgress(10); // Start

    try {
        // 1. Upload
        const formData = new FormData();
        formData.append('pdf', file);
        const uploadRes = await apiCall('/pdf/upload-pdf', 'POST', formData, true);
        const docId = uploadRes.document_id;
        
        setUploadProgress(40);

        // 2. Process
        await apiCall('/pdf/process-pdf', 'POST', { document_id: docId });
        setUploadProgress(70);

        // 3. Poll for status
        let attempts = 0;
        const poll = setInterval(async () => {
            attempts++;
            try {
                const statusRes = await apiCall(`/status/status/${docId}`);
                if (statusRes.status === 'ready' || attempts > 20) {
                    clearInterval(poll);
                    setUploadProgress(100);
                    
                    // Add to list
                    const newFile = { 
                        id: docId, 
                        name: file.name, 
                        fileObj: file, // Keep blob for preview
                        timestamp: new Date().toLocaleDateString(), 
                        status: 'ready' 
                    };
                    setFiles(prev => [newFile, ...prev]);
                    setActiveFileId(docId);
                    
                    setIsUploading(false);
                    setUploadProgress(0);

                    // --- STOPPED AUTOMATIC SUMMARY ---
                    // Instead of calling /pdf/summary, just show a ready message.
                    setMessages(prev => ({ 
                        ...prev, 
                        [docId]: [{ role: 'assistant', text: `I've analyzed ${file.name}. Ready to chat! What would you like to know?` }] 
                    }));
                }
            } catch (err) {
                console.error(err);
                clearInterval(poll);
                setIsUploading(false);
            }
        }, 1000);

    } catch (error) {
        console.error(error);
        setIsUploading(false);
        alert("Upload failed: " + error.message);
    }
  };

  const handleSendMessage = async (text) => {
    if (!text.trim() || !activeFileId) return;
    
    // Optimistic Update
    setMessages(prev => ({ ...prev, [activeFileId]: [...(prev[activeFileId] || []), { role: 'user', text }] }));
    setAiTyping(true);

    try {
        const res = await apiCall('/chat/chat', 'POST', {
            document_id: activeFileId,
            query: text
        });
        
        setMessages(prev => ({ ...prev, [activeFileId]: [...(prev[activeFileId] || []), { role: 'assistant', text: res.answer }] }));
    } catch (error) {
        setMessages(prev => ({ ...prev, [activeFileId]: [...(prev[activeFileId] || []), { role: 'assistant', text: "Sorry, I encountered an error answering that." }] }));
    } finally {
        setAiTyping(false);
    }
  };

  const handleNewChat = () => {
    setActiveFileId(null);
    if (isMobile) setIsSidebarOpen(false);
    setLayoutMode('standard'); 
    setIsPdfExpanded(false);
  };

  const handleDeleteClick = (e, fileId) => { e.stopPropagation(); setFileToDelete(fileId); };

  const confirmDelete = async () => {
    if (fileToDelete) {
      try {
          await apiCall(`/pdf/pdfs/${fileToDelete}`, 'DELETE');
          setFiles(prev => prev.filter(f => f.id !== fileToDelete));
          if (activeFileId === fileToDelete) { setActiveFileId(null); setLayoutMode('standard'); setIsPdfExpanded(false); }
          const newMessages = { ...messages };
          delete newMessages[fileToDelete];
          setMessages(newMessages);
      } catch (e) {
          alert("Failed to delete");
      }
    }
    setFileToDelete(null);
  };

  const handleLogoutClick = () => setShowLogoutConfirm(true);
  
  const confirmLogout = async () => {
    try {
        await apiCall('/auth/logout', 'POST');
        setShowLogoutConfirm(false);
        setView('landing');
        setUser(null);
    } catch (e) {
        console.error(e);
    }
  };

  const toggleMindMap = async () => {
    if (layoutMode === 'standard') { 
      setLayoutMode('mindmap'); 
      setLeftPanelContent('chat'); 
      setRightPanelCollapsed(false);

      // Fetch Mind Map if not exists
      if (!mindMapData[activeFileId]) {
          try {
              const res = await apiCall('/pdf/mindmap', 'POST', { document_id: activeFileId });
              setMindMapData(prev => ({ ...prev, [activeFileId]: res.mindmap }));
          } catch (e) {
              setMindMapData(prev => ({ ...prev, [activeFileId]: "Error generating mind map." }));
          }
      }

    } else { 
      // Closing Mind Map returns to Default
      setLayoutMode('standard'); 
      setRightPanelCollapsed(false); 
    }
  };

  const toggleLeftPanelContent = () => { setLeftPanelContent(prev => prev === 'chat' ? 'pdf' : 'chat'); };

  const handlePdfExpand = (isExpanded) => {
    setIsPdfExpanded(isExpanded);
    if (isExpanded) { setIsSidebarOpen(false); }
  };

  const toggleMindMapExpand = () => {
    setIsMindMapExpanded(!isMindMapExpanded);
    if (!isMindMapExpanded) { setIsSidebarOpen(false); }
  };

  if (view === 'landing') return <LandingPage onGetStarted={() => { setAuthType('signup'); setView('auth'); }} onLogin={() => { setAuthType('login'); setView('auth'); }} />;
  if (view === "auth") return <AuthPage type={authType} onSwitch={() => setAuthType(authType === "login" ? "signup" : "login")} onSuccess={handleAuth} onBack={() => setView("landing")} />;

  const activeFile = files.find(f => f.id === activeFileId);
  const activeMessages = activeFileId ? (messages[activeFileId] || []) : [];

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden font-sans relative">
      {isMobile && isSidebarOpen && <div className="fixed inset-0 bg-slate-900/50 z-20 backdrop-blur-sm" onClick={() => setIsSidebarOpen(false)} />}

      {/* Sidebar */}
      <aside className={`bg-white border-r border-slate-200 flex flex-col z-30 shadow-xl shadow-blue-900/5 transition-all duration-300 ease-in-out ${isMobile ? `fixed h-full top-0 left-0 ${isSidebarOpen ? 'translate-x-0 w-[280px]' : '-translate-x-full w-[280px]'}` : (isSidebarOpen ? 'w-[280px]' : 'w-[80px]')}`}>
        <div className={`flex items-center h-20 shrink-0 border-b border-slate-100 transition-all cursor-pointer hover:bg-slate-50 ${isSidebarOpen ? 'px-6 justify-between' : 'justify-center'}`} onClick={() => !isMobile && setIsSidebarOpen(!isSidebarOpen)}>
            <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-purple-600 rounded-lg flex items-center justify-center text-white font-bold shadow-md shadow-blue-600/20 shrink-0"><Brain size={18} /></div>
                {(isSidebarOpen || isMobile) && <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="font-bold text-lg tracking-tight bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent whitespace-nowrap">InSightPDF</motion.span>}
            </div>
            {isMobile && <button onClick={(e) => { e.stopPropagation(); setIsSidebarOpen(false); }} className="text-slate-400 hover:text-slate-600"><X size={20} /></button>}
        </div>

        <div className="p-4">
          <button onClick={handleNewChat} className={`flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold transition-all shadow-lg shadow-blue-600/20 cursor-pointer group active:scale-[0.98] ${isSidebarOpen || isMobile ? 'w-full py-3 px-4 rounded-xl' : 'w-12 h-12 rounded-full'}`} title={!isSidebarOpen && !isMobile ? "New Chat" : ""}>
            <Plus size={20} className={(!isMobile && !isSidebarOpen) ? "" : "group-hover:rotate-90 transition-transform duration-300"} />
            {(isSidebarOpen || isMobile) && <span>New Chat</span>}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1 custom-scrollbar">
          {files.map(file => (
              <button key={file.id} onClick={() => { setActiveFileId(file.id);  if(isMobile) setIsSidebarOpen(false); setLayoutMode('standard'); setIsPdfExpanded(false); }} className={`w-full group flex items-center gap-3 p-3 rounded-xl text-left transition-all border ${activeFileId === file.id ? 'bg-blue-50 border-blue-100 text-blue-700 shadow-sm' : 'bg-transparent border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900'} ${(!isSidebarOpen && !isMobile) ? 'justify-center' : ''}`} title={(!isSidebarOpen && !isMobile) ? file.name : ""}>
                <FileText size={18} className={activeFileId === file.id ? 'text-blue-600' : 'text-slate-400'} />
                {(isSidebarOpen || isMobile) && <div className="flex-1 overflow-hidden"><div className="truncate font-medium text-sm">{file.name}</div><div className="text-[10px] opacity-70">{file.timestamp}</div></div>}
                {(isSidebarOpen || isMobile) && <div className="flex items-center gap-2"><div onClick={(e) => handleDeleteClick(e, file.id)} className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-md opacity-0 group-hover:opacity-100 transition-all"><Trash2 size={14} /></div>{activeFileId === file.id && <ChevronRight size={14} />}</div>}
              </button>
          ))}
        </div>

        <div className="p-4 border-t border-slate-100 bg-slate-50/50">
          <div className={`flex items-center gap-3 p-2 rounded-xl hover:bg-white hover:shadow-sm transition-all cursor-pointer border border-transparent hover:border-slate-100 ${(!isSidebarOpen && !isMobile) ? 'justify-center' : ''}`}>
            <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center text-white shadow-sm"><User size={16} /></div>
            {(isSidebarOpen || isMobile) && <div className="flex-1 overflow-hidden"><div className="font-semibold text-sm text-slate-800 truncate">{user?.name}</div><div className="text-xs text-slate-500 truncate">Free Plan</div></div>}
            {(isSidebarOpen || isMobile) && <LogOut size={16} className="text-slate-400 hover:text-red-500 transition-colors" onClick={handleLogoutClick} />}
          </div>
          {(!isSidebarOpen && !isMobile) && <div className="mt-2 flex justify-center"><button onClick={handleLogoutClick} className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"><LogOut size={18} /></button></div>}
        </div>
      </aside>

      <main className="flex-1 flex flex-col relative overflow-hidden bg-slate-50">
        {!activeFileId && !isUploading && <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-50/80 backdrop-blur-sm z-10 p-8"><div className="w-20 h-20 bg-white rounded-3xl flex items-center justify-center shadow-xl shadow-blue-900/5 mb-6 animate-in zoom-in duration-500"><UploadCloud size={40} className="text-blue-600" /></div><h2 className="text-3xl font-bold text-slate-800 mb-3 text-center">Upload a Document</h2><p className="text-slate-500 text-center max-w-md mb-8 px-4">Drag and drop your PDF here, or click the button below to start chatting with your data.</p><label className="bg-slate-900 text-white px-8 py-4 rounded-xl font-bold hover:bg-slate-800 transition-all cursor-pointer shadow-lg hover:shadow-xl hover:-translate-y-1 flex items-center gap-3"><Plus size={20} />Select PDF<input type="file" className="hidden" accept=".pdf" onChange={handleFileUpload} /></label></div>}

        {isUploading && <div className="absolute inset-0 z-50 bg-white/80 backdrop-blur-md flex flex-col items-center justify-center px-6"><div className="w-full max-w-sm"><div className="flex justify-between text-sm font-bold text-slate-700 mb-2"><span>Uploading...</span><span>{uploadProgress}%</span></div><div className="h-2 bg-slate-200 rounded-full overflow-hidden"><motion.div initial={{ width: 0 }} animate={{ width: `${uploadProgress}%` }} className="h-full bg-blue-600 rounded-full" /></div></div></div>}

        {activeFileId && (
          <div className="flex-1 flex overflow-hidden relative">
            <LayoutGroup>
              {/* LEFT PANEL */}
              <motion.div 
                layout
                className={`flex flex-col border-r border-slate-200 transition-all duration-300 ${
                  isPdfExpanded ? 'fixed inset-0 z-40 bg-white w-full h-full' : 
                  (isMobile ? (layoutMode === 'standard' ? 'hidden' : 'w-full') : 
                  (layoutMode === 'mindmap' && rightPanelCollapsed ? 'w-[calc(100%-48px)]' : 'w-1/2'))
                }`}
              >
                 {layoutMode === 'mindmap' && !isMobile && !isPdfExpanded && (
                   <div className="h-14 border-b border-slate-200 bg-white flex items-center px-4 justify-between shrink-0">
                     <span className="font-semibold text-slate-700 flex items-center gap-2">
                       {leftPanelContent === 'chat' ? <MessageSquare size={18} className="text-blue-600"/> : <FileText size={18} className="text-blue-600"/>}
                       {leftPanelContent === 'chat' ? 'Chat Assistant' : 'Document Viewer'}
                     </span>
                     <button onClick={toggleLeftPanelContent} className="bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 transition-colors flex items-center gap-2"><RefreshCw size={12} />Switch to {leftPanelContent === 'chat' ? 'PDF' : 'Chat'}</button>
                   </div>
                 )}

                 <div className="flex-1 min-h-0 flex flex-col">
                   {(layoutMode === 'standard' || leftPanelContent === 'pdf') ? (
                       <DocumentViewer fileObj={activeFile?.fileObj} fileId={activeFile?.id} /> 
                   ) : (
                       <ChatInterface 
                         messages={activeMessages} 
                         onSend={handleSendMessage} 
                         isTyping={aiTyping} 
                         onShowMindMap={null} 
                         showHeader={false} 
                         initialScrollPosition={chatScrollRef.current}
                         saveScrollPosition={(pos) => chatScrollRef.current = pos}
                        />
                   )}
                 </div>
              </motion.div>

              {/* RIGHT PANEL */}
              {!isPdfExpanded && (
                layoutMode === 'standard' ? (
                  <motion.div layout className={`flex flex-col bg-white ${isMobile ? 'w-full' : 'flex-1'}`}>
                    <ChatInterface 
                      messages={activeMessages} 
                      onSend={handleSendMessage} 
                      isTyping={aiTyping} 
                      onShowMindMap={toggleMindMap} 
                      showHeader={true}
                      initialScrollPosition={chatScrollRef.current}
                      saveScrollPosition={(pos) => chatScrollRef.current = pos}
                    />
                  </motion.div>
                ) : (
                  <motion.div 
                    layout 
                    className={`${rightPanelCollapsed ? 'w-12 bg-slate-50 border-l border-slate-200 flex flex-col items-center py-4' : 'flex-1 flex flex-col bg-white'} ${isMindMapExpanded ? 'fixed inset-0 z-50' : ''} transition-all duration-300`}
                  >
                    {rightPanelCollapsed ? (
                      <button onClick={() => setRightPanelCollapsed(false)} className="p-2 hover:bg-slate-200 rounded-lg text-slate-500 transition-colors" title="Expand Panel"><PanelRightOpen size={20}/></button>
                    ) : (
                      <MindMapViewer 
                        onCollapse={() => setRightPanelCollapsed(true)} 
                        isExpanded={isMindMapExpanded} 
                        onToggleExpand={toggleMindMapExpand} 
                        onClose={toggleMindMap} // Exit Mind Map Mode
                        data={mindMapData[activeFileId]}
                        version={mindMapVersion}
                        setVersion={setMindMapVersion}
                      />
                    )}
                  </motion.div>
                )
              )}
            </LayoutGroup>
          </div>
        )}
      </main>

      <AnimatePresence>
        {fileToDelete && <ConfirmationModal isOpen={true} title="Delete Chat?" message="Are you sure you want to delete this chat?" onConfirm={confirmDelete} onCancel={() => setFileToDelete(null)} confirmText="Delete" isDangerous={true} />}
        {showLogoutConfirm && <ConfirmationModal isOpen={true} title="Log Out?" message="Are you sure you want to log out?" onConfirm={confirmLogout} onCancel={() => setShowLogoutConfirm(false)} confirmText="Log Out" isDangerous={true} />}
      </AnimatePresence>
    </div>
  );
}
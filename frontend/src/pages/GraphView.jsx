import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  ReactFlow,
  MiniMap,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import dagre from 'dagre';
import { supabase } from '../lib/supabase';
import { apiFetch } from '../lib/api';
import { useProject } from '../context/ProjectContext';
import Navbar from '../components/Navbar';
import CommitNode from '../components/CommitNode';
import './GraphView.css';

const nodeTypes = {
  commitNode: CommitNode,
};

// Layout configuration
const nodeWidth = 240;
const nodeHeight = 220;

const getLayoutedElements = (nodes, edges) => {
  // 1. Group nodes into independent trees based on their root
  const childrenMap = new Map();
  const hasParent = new Set();
  const nodeMap = new Map(nodes.map(n => [n.id, n]));
  
  edges.forEach((edge) => {
    if (!childrenMap.has(edge.source)) childrenMap.set(edge.source, []);
    childrenMap.get(edge.source).push(edge.target);
    hasParent.add(edge.target);
  });
  
  const roots = nodes.filter(node => !hasParent.has(node.id));
  
  // Sort roots by created_at so chronological order is maintained left-to-right
  roots.sort((a, b) => new Date(a.data?.commit?.created_at || 0) - new Date(b.data?.commit?.created_at || 0));

  let currentGlobalX = 0;
  const newNodes = [];
  const globalNodesep = 80;

  // 2. Layout each tree completely independently
  roots.forEach(root => {
    const treeNodes = [];
    const treeEdges = [];
    
    // BFS to gather all nodes and edges for this specific tree
    const queue = [root.id];
    const visited = new Set();
    
    while(queue.length > 0) {
      const currId = queue.shift();
      if (visited.has(currId)) continue;
      visited.add(currId);
      
      treeNodes.push(nodeMap.get(currId));
      
      const children = childrenMap.get(currId) || [];
      children.forEach(childId => {
        treeEdges.push({ source: currId, target: childId });
        queue.push(childId);
      });
    }

    // 3. Run Dagre only on this isolated tree
    const dagreGraph = new dagre.graphlib.Graph();
    dagreGraph.setDefaultEdgeLabel(() => ({}));
    dagreGraph.setGraph({ rankdir: 'TB', nodesep: 80, ranksep: 120 });

    treeNodes.forEach(node => {
      dagreGraph.setNode(node.id, { width: nodeWidth, height: nodeHeight });
    });

    treeEdges.forEach(edge => {
      dagreGraph.setEdge(edge.source, edge.target);
    });

    dagre.layout(dagreGraph);

    // Find the bounding box of this tree so we know how much to offset the next tree
    let minX = Infinity;
    let maxX = -Infinity;
    
    treeNodes.forEach(node => {
      const pos = dagreGraph.node(node.id);
      if (pos.x < minX) minX = pos.x;
      if (pos.x > maxX) maxX = pos.x;
    });

    // Dagre might assign negative X coordinates, calculate total width
    // pos.x is the center of the node, so add/sub half width for bounds
    const treeLeftBound = minX - (nodeWidth / 2);
    const treeRightBound = maxX + (nodeWidth / 2);
    const treeWidth = treeRightBound - treeLeftBound;

    // 4. Shift all nodes in this tree to the currentGlobalX and save them
    treeNodes.forEach(node => {
      const pos = dagreGraph.node(node.id);
      // Shift pos.x so that treeLeftBound aligns exactly with currentGlobalX
      const shiftedX = currentGlobalX + (pos.x - (nodeWidth / 2) - treeLeftBound);
      
      newNodes.push({
        ...node,
        targetPosition: 'top',
        sourcePosition: 'bottom',
        position: {
          x: shiftedX,
          y: pos.y - (nodeHeight / 2),
        },
      });
    });

    // Advance the global X cursor for the next root tree
    currentGlobalX += treeWidth + globalNodesep;
  });

  return { nodes: newNodes, edges };
};

export default function GraphView() {
  const navigate = useNavigate();
  
  const { activeProjectId } = useProject();
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  
  const [isLoading, setIsLoading] = useState(true);
  const [selectedCommit, setSelectedCommit] = useState(null);
  const [isSidePanelOpen, setIsSidePanelOpen] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  
  // Approve Modal States
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [isApproving, setIsApproving] = useState(false);

  useEffect(() => {
    fetchFreshCommits();
  }, [activeProjectId]);

  const fetchFreshCommits = async () => {
    setIsLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      if (!activeProjectId) return;
      
      const res = await apiFetch(`/api/commits?limit=150&project_id=${activeProjectId}`, {}, session.access_token);
      const commits = res.commits || [];
      
      console.log('[GraphView] Fetched commits:', commits.length, commits);
      
      const initialNodes = commits.map(commit => ({
        id: commit.id,
        type: 'commitNode',
        data: { commit },
        position: { x: 0, y: 0 },
      }));
      
      const nodeIds = new Set(initialNodes.map(n => n.id));
      
      const initialEdges = commits
        .filter(c => c.parent_commit_id && nodeIds.has(c.parent_commit_id))
        .map(commit => ({
          id: `e-${commit.parent_commit_id}-${commit.id}`,
          source: commit.parent_commit_id,
          target: commit.id,
          type: 'smoothstep',
          animated: true,
          style: { stroke: '#10b981', strokeWidth: 2 }
        }));
        
      const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements(
        initialNodes,
        initialEdges
      );
      
      setNodes(layoutedNodes);
      setEdges(layoutedEdges);
      
      // Update selected commit if it was updated (e.g. approved)
      if (selectedCommit) {
        const updatedCommit = commits.find(c => c.id === selectedCommit.id);
        if (updatedCommit) setSelectedCommit(updatedCommit);
      }
      
    } catch (err) {
      console.error("Failed to fetch commits for graph:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const onNodeClick = useCallback((event, node) => {
    setSelectedCommit(node.data.commit);
    setIsSidePanelOpen(true);
  }, []);
  
  const closeSidePanel = () => {
    setIsSidePanelOpen(false);
    // Don't clear selected commit immediately so animation runs smooth
    setTimeout(() => {
      if (!isSidePanelOpen) setSelectedCommit(null);
    }, 300);
  };

  const handleFork = () => {
    if (selectedCommit) {
      navigate("/dashboard", { state: { forkFrom: selectedCommit } });
    }
  };

  const handleApprove = async () => {
    if (!selectedCommit) return;
    setIsApproving(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await apiFetch(`/api/commits/${selectedCommit.id}/approve`, { method: "POST" }, session.access_token);
      
      setShowApproveModal(false);
      // Re-fetch to update all graph nodes with the new presigned URL and status
      fetchFreshCommits();
      
    } catch (err) {
      console.error("Approval failed:", err);
      alert(err.message || "Approval failed");
    } finally {
      setIsApproving(false);
    }
  };

  return (
    <div className="graph-layout">
      <Navbar />
      
      <main className="graph-main">
        <div className="graph-header">
          <h2>Lineage Graph</h2>
          <div className="graph-actions">
            <button className="btn btn-outline" onClick={fetchFreshCommits} disabled={isLoading}>
              {isLoading ? "Refreshing..." : "Refresh"}
            </button>
          </div>
        </div>
        
        <div className="graph-container">
          {nodes.length >= 150 && !isLoading && (
            <div style={{ position: 'absolute', top: 16, left: '50%', transform: 'translateX(-50%)', backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)', padding: '6px 12px', borderRadius: '20px', fontSize: '0.8rem', zIndex: 20, border: '1px solid var(--border-color)', boxShadow: '0 4px 12px rgba(0,0,0,0.5)' }}>
              Showing 150 most recent generations.
            </div>
          )}
          {nodes.length === 0 && !isLoading && (
            <div className="empty-graph" style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', color: 'var(--text-secondary)', zIndex: 10 }}>
              No generations found.
            </div>
          )}
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onNodeClick={onNodeClick}
            nodeTypes={nodeTypes}
            fitView
            minZoom={0.1}
            nodesDraggable={false}
            proOptions={{ hideAttribution: true }}
            attributionPosition="bottom-left"
            className="dark-theme-flow"
          >
            <Background color="var(--border-color)" gap={16} />
            <Controls />
            <MiniMap 
              nodeColor={(n) => {
                if (n.data?.commit?.status === 'approved') return '#10b981'; // emerald
                if (n.data?.commit?.status === 'rejected') return '#ef4444'; // red
                return '#374151'; // gray
              }}
              maskColor="rgba(0, 0, 0, 0.7)"
            />
          </ReactFlow>
        </div>
      </main>

      {/* Side Panel (Drawer) */}
      <div className={`side-panel ${isSidePanelOpen ? 'open' : ''}`}>
        <button className="close-panel-btn" onClick={closeSidePanel}>✕</button>
        
        {selectedCommit && (
          <div className="panel-content">
            <div className="panel-badge-row">
              <span className={`status-badge status-${selectedCommit.status}`}>
                {selectedCommit.status === 'approved' && <span style={{marginRight: '4px'}}>🔒</span>}
                {selectedCommit.status}
              </span>
              <span className="mono">{new Date(selectedCommit.created_at).toLocaleDateString()}</span>
            </div>

            <div 
              className="panel-preview"
              onClick={() => setIsLightboxOpen(true)}
              title="Click to expand"
            >
              {selectedCommit.presigned_url ? (
                <img src={selectedCommit.presigned_url} alt={selectedCommit.prompt} />
              ) : (
                <div className="no-asset">No media asset found</div>
              )}
            </div>

            <div className="info-block" style={{ marginTop: 'var(--space-md)' }}>
              <h4>Prompt</h4>
              <p className="prompt-text">{selectedCommit.prompt}</p>
              {selectedCommit.note && (
                <p className="commit-note" style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '8px' }}>
                  <strong>Note:</strong> {selectedCommit.note}
                </p>
              )}
              {selectedCommit.parent_commit_id && (
                <div style={{ marginTop: '12px', padding: '8px', backgroundColor: 'var(--bg-primary)', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Forked from:</span>
                  <Link to={`/commit/${selectedCommit.parent_commit_id}`} style={{ fontSize: '0.85rem', color: 'var(--accent-text)', textDecoration: 'none', display: 'block' }}>
                    View Parent Generation →
                  </Link>
                </div>
              )}
            </div>

            <div className="info-grid" style={{ gridTemplateColumns: '1fr', gap: '8px' }}>
              <div className="info-item">
                <span className="info-label">Provider / Model</span>
                <span className="info-value mono" style={{ fontSize: '0.8rem' }}>
                  {selectedCommit.provider} • {selectedCommit.model}
                </span>
              </div>
              {selectedCommit.status === 'approved' && selectedCommit.approved_at && (
                <div className="info-item">
                  <span className="info-label">Approved On</span>
                  <span className="info-value mono" style={{ fontSize: '0.8rem' }}>
                    {new Date(selectedCommit.approved_at).toLocaleString()}
                  </span>
                </div>
              )}
            </div>

            <div className="panel-actions">
              <Link to={`/commit/${selectedCommit.id}`} className="btn btn-outline full-width">
                View Full Details
              </Link>
              <button className="btn btn-primary full-width" onClick={handleFork}>
                Fork this Generation
              </button>
              
              {selectedCommit.status !== 'approved' ? (
                <button 
                  className="btn btn-outline approve-btn full-width"
                  style={{ borderColor: 'var(--accent-color)', color: 'var(--accent-color)' }}
                  onClick={() => setShowApproveModal(true)}
                >
                  Approve
                </button>
              ) : (
                <button className="btn btn-outline full-width" onClick={() => {
                  navigator.clipboard.writeText(`${window.location.origin}/verify/${selectedCommit.id}`);
                  alert("Share link copied!");
                }}>
                  Copy Share Link
                </button>
              )}
            </div>
          </div>
        )}
      </div>
      
      {/* Overlay to close panel when clicking outside */}
      {isSidePanelOpen && (
        <div className="side-panel-overlay" onClick={closeSidePanel}></div>
      )}

      {/* Lightbox Modal */}
      {isLightboxOpen && selectedCommit?.presigned_url && (
        <div className="lightbox-overlay animate-fade-in" onClick={() => setIsLightboxOpen(false)} style={{ zIndex: 1100 }}>
          <button className="lightbox-close" onClick={() => setIsLightboxOpen(false)}>✕</button>
          <img 
            src={selectedCommit.presigned_url} 
            alt="Fullscreen" 
            className="lightbox-image" 
            onClick={(e) => e.stopPropagation()} 
          />
        </div>
      )}

      {/* Approve Modal */}
      {showApproveModal && selectedCommit && (
        <div className="lightbox-overlay animate-fade-in" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200 }}>
          <div className="modal-content card" style={{ maxWidth: '400px', width: '90%', padding: '24px', background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px' }} onClick={e => e.stopPropagation()}>
            <h3 style={{ marginTop: 0, color: 'var(--text-primary)' }}>Approve Generation</h3>
            <p style={{ color: 'var(--text-secondary)', lineHeight: '1.5' }}>
              Are you sure? This will permanently lock the asset in B2 with Object Lock and cannot be undone.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
              <button 
                className="btn btn-outline" 
                onClick={() => setShowApproveModal(false)}
                disabled={isApproving}
              >
                Cancel
              </button>
              <button 
                className="btn btn-primary" 
                onClick={handleApprove}
                disabled={isApproving}
              >
                {isApproving ? "Approving..." : "Confirm Approve"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

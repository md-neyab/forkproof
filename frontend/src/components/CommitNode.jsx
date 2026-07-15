import { Handle, Position } from '@xyflow/react';

export default function CommitNode({ data }) {
  const { commit } = data;
  
  return (
    <div className="commit-node-wrapper">
      <Handle type="target" position={Position.Top} className="node-handle" />
      
      <div className={`commit-node-content status-${commit.status}`}>
        <div className="node-thumbnail">
          {commit.presigned_url ? (
            <img src={commit.presigned_url} alt="Thumbnail" />
          ) : (
            <div className="no-thumbnail">No media</div>
          )}
          <div className="node-status-badge">
            {commit.status === 'approved' && <span style={{marginRight: '2px'}}>🔒</span>}
            {commit.status}
          </div>
        </div>
        
        <div className="node-details">
          <p className="node-prompt">{commit.prompt.length > 30 ? commit.prompt.substring(0, 30) + '...' : commit.prompt}</p>
          <span className="node-model">{commit.model}</span>
        </div>
      </div>
      
      <Handle type="source" position={Position.Bottom} className="node-handle" />
    </div>
  );
}

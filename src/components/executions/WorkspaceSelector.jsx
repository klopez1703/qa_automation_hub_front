import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Terminal, Layers, ChevronDown, Check, ArrowLeftRight } from "lucide-react";
import { useWorkspace } from "../../context/WorkspaceContext";

export default function WorkspaceSelector({ activeWorkspace: workspace, allowPipelines }) {
  const { setWorkspace, workspaces } = useWorkspace();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (ws) => {
    setWorkspace(ws.id);
    setIsOpen(false);
    navigate(ws.defaultRoute, { replace: true });
  };

  const ActiveIcon = workspace.id === "azure-pipelines" ? Terminal : Layers;

  return (
    <div className="sidebar-workspace-selector" ref={dropdownRef}>
      <button
        type="button"
        className="sidebar-workspace-btn"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
      >
        <div className="sidebar-workspace-icon">
          <ActiveIcon size={18} />
        </div>

        <div className="sidebar-workspace-text">
          <strong>{workspace.name}</strong>
          <span>{workspace.subtitle}</span>
        </div>

        <ChevronDown
          size={16}
          className={`sidebar-workspace-chevron ${isOpen ? "open" : ""}`}
        />
      </button>

      {isOpen && (
        <div className="sidebar-workspace-menu" role="listbox">
          <div className="sidebar-workspace-menu-header">
            <ArrowLeftRight size={12} />
            <span>Cambiar Workspace</span>
          </div>

          {workspaces.filter((ws) => allowPipelines || ws.id !== "azure-pipelines").map((ws) => {
            const isSelected = ws.id === workspace.id;
            const ItemIcon = ws.id === "azure-pipelines" ? Terminal : Layers;

            return (
              <button
                key={ws.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`sidebar-workspace-option ${isSelected ? "selected" : ""}`}
                onClick={() => handleSelect(ws)}
              >
                <div className="sidebar-workspace-option-left">
                    <div className="iconItem">
                        <ItemIcon size={15} className="sidebar-workspace-option-icon" />
                    </div>
                  <div className="sidebarWorkspace">
                    <strong>{ws.name}</strong>
                    <span>{ws.subtitle}</span>
                  </div>
                </div>
                {isSelected && <Check size={15} className="sidebar-workspace-check" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

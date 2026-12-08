(function (global) {
  "use strict";

  const C = global.OakhavenConfig;

  class MobileControls {
    constructor() {
      this.autoDetected = typeof C.detectMobileDevice === "function" ? C.detectMobileDevice() : false;
      this.manualMode = null; // null | "mobile" | "desktop"
      this.isTouchMode = this.autoDetected;

      // Virtual joystick (bottom-left)
      this.joystickPointerId = null;
      this.originX = 94;
      this.originY = 0;
      this.stickX = 94;
      this.stickY = 0;
      this.baseRadius = 52;
      this.knobRadius = 22;
      this.dx = 0.0;
      this.dy = 0.0;
      this.magnitude = 0.0;
      this.isSprinting = false;
      this.lastMoveDir = [0.0, 1.0];

      // Flash feedback on action tap
      this.tapFlash = {};
    }

    refreshDetection() {
      this.autoDetected = typeof C.detectMobileDevice === "function" ? C.detectMobileDevice() : false;
      if (this.manualMode === null) {
        this.isTouchMode = this.autoDetected;
      } else {
        this.isTouchMode = this.manualMode === "mobile";
      }
      return this.isTouchMode;
    }

    onPointerTypeObserved(pointerType) {
      if (pointerType === "touch" && this.manualMode === null) {
        this.isTouchMode = true;
      }
    }

    toggleMode() {
      const next = this.isTouchMode ? "desktop" : "mobile";
      this.manualMode = next;
      this.isTouchMode = next === "mobile";
      this.resetInput();
      return this.isTouchMode;
    }

    getModeLabel() {
      return this.isTouchMode ? "Mode: HP (Sentuh)" : "Mode: Laptop";
    }

    resetInput() {
      this.joystickPointerId = null;
      this.dx = 0.0;
      this.dy = 0.0;
      this.magnitude = 0.0;
      this.isSprinting = false;
    }

    getDefaultJoystickCenter(viewH) {
      return [94, viewH - 96];
    }

    getActionButtons(viewW, viewH, nearbyNpc) {
      return [
        {
          action: "attack",
          cx: viewW - 70,
          cy: viewH - 76,
          r: 36,
          label: "SERANG",
          sub: "5 ST",
          color: "#e5a932",
          fill: "rgba(180, 120, 28, 0.72)",
          active: true,
        },
        {
          action: "skill",
          cx: viewW - 148,
          cy: viewH - 58,
          r: 27,
          label: "SKILL",
          sub: "30 ST",
          color: "#f05a32",
          fill: "rgba(165, 50, 28, 0.74)",
          active: true,
        },
        {
          action: "dodge",
          cx: viewW - 58,
          cy: viewH - 154,
          r: 27,
          label: "DODGE",
          sub: "15 ST",
          color: "#5cb4ff",
          fill: "rgba(38, 92, 165, 0.74)",
          active: true,
        },
        {
          action: "interact",
          cx: viewW - 138,
          cy: viewH - 134,
          r: 26,
          label: nearbyNpc ? "AKSI" : "E",
          sub: nearbyNpc ? "Pakai" : "",
          color: nearbyNpc ? "#64f09c" : "#6a7288",
          fill: nearbyNpc ? "rgba(36, 125, 72, 0.85)" : "rgba(30, 34, 46, 0.65)",
          active: Boolean(nearbyNpc),
        },
      ];
    }

    getUtilityButtons(viewW) {
      const boxW = viewW < 700 ? 280 : 300;
      const boxX = viewW - boxW - 20;
      const y = 69;
      const h = 30;
      const gap = 5;
      const items = [
        ["bag", "Tas"],
        ["map", "Peta"],
        ["help", "Info"],
        ["mute", "Suara"],
        ["fullscreen", "Layar"],
      ];
      const w = Math.floor((boxW - gap * (items.length - 1)) / items.length);
      return items.map(([action, label], i) => ({
        action,
        label,
        x: boxX + i * (w + gap),
        y,
        w,
        h,
      }));
    }

    hitUtilityButton(lx, ly, viewW) {
      if (!this.isTouchMode) return null;
      for (const b of this.getUtilityButtons(viewW)) {
        if (C.pointInRect(lx, ly, b)) {
          this.tapFlash[b.action] = 0.16;
          return b.action;
        }
      }
      return null;
    }

    hitActionButton(lx, ly, viewW, viewH, nearbyNpc) {
      if (!this.isTouchMode) return null;
      const btns = this.getActionButtons(viewW, viewH, nearbyNpc);
      for (const b of btns) {
        if (Math.hypot(lx - b.cx, ly - b.cy) <= b.r + 6) {
          this.tapFlash[b.action] = 0.16;
          return b.action;
        }
      }
      return null;
    }

    tryStartJoystick(pointerId, lx, ly, viewW, viewH) {
      if (!this.isTouchMode || this.joystickPointerId !== null) return false;
      const [defX, defY] = this.getDefaultJoystickCenter(viewH);
      const nearDefault = Math.hypot(lx - defX, ly - defY) <= this.baseRadius * 2.1;
      const inLeftZone = lx <= viewW * 0.44 && ly >= Math.max(150, viewH * 0.42);
      if (!nearDefault && !inLeftZone) return false;

      this.joystickPointerId = pointerId;
      this.originX = Math.max(66, Math.min(viewW * 0.36, lx));
      this.originY = Math.max(170, Math.min(viewH - 66, ly));
      this._updateKnob(lx, ly);
      return true;
    }

    moveJoystick(pointerId, lx, ly) {
      if (this.joystickPointerId === null || pointerId !== this.joystickPointerId) return false;
      this._updateKnob(lx, ly);
      return true;
    }

    endJoystick(pointerId) {
      if (this.joystickPointerId === null || pointerId !== this.joystickPointerId) return false;
      this.resetInput();
      return true;
    }

    _updateKnob(lx, ly) {
      const rx = lx - this.originX;
      const ry = ly - this.originY;
      const dist = Math.hypot(rx, ry);
      const clamped = Math.min(this.baseRadius, dist);
      const ang = Math.atan2(ry, rx);

      this.stickX = this.originX + Math.cos(ang) * clamped;
      this.stickY = this.originY + Math.sin(ang) * clamped;
      this.magnitude = dist / this.baseRadius;

      if (this.magnitude < 0.14) {
        this.dx = 0.0;
        this.dy = 0.0;
        this.isSprinting = false;
      } else {
        this.dx = Math.cos(ang);
        this.dy = Math.sin(ang);
        this.lastMoveDir = [this.dx, this.dy];
        this.isSprinting = this.magnitude >= 0.82;
      }
    }

    getMovementVector() {
      if (!this.isTouchMode || this.joystickPointerId === null) return null;
      return {
        dx: this.dx,
        dy: this.dy,
        isSprinting: this.isSprinting,
      };
    }

    computeSmartAimScreenPos(player, targets, camX, camY) {
      const pcx = player.x + 24;
      const pcy = player.y + 24;
      let bestTarget = null;
      let bestDist = 175.0;

      if (Array.isArray(targets)) {
        for (const t of targets) {
          if (!t.isAlive()) continue;
          const [tcx, tcy] = t.getCenter();
          const d = Math.hypot(tcx - pcx, tcy - pcy);
          if (d < bestDist) {
            bestDist = d;
            bestTarget = [tcx, tcy];
          }
        }
      }

      if (bestTarget) {
        return [bestTarget[0] - camX, bestTarget[1] - camY];
      }

      let aimDx = this.dx !== 0 || this.dy !== 0 ? this.dx : null;
      let aimDy = this.dx !== 0 || this.dy !== 0 ? this.dy : null;
      if (aimDx === null) {
        const dirMap = { east: [1, 0], west: [-1, 0], north: [0, -1], south: [0, 1] };
        const d = dirMap[player.direction] || [0, 1];
        aimDx = d[0];
        aimDy = d[1];
      }
      return [pcx + aimDx * 64 - camX, pcy + aimDy * 64 - camY];
    }

    update(dt) {
      for (const k of Object.keys(this.tapFlash)) {
        this.tapFlash[k] = Math.max(0.0, this.tapFlash[k] - dt);
      }
    }

    drawUtilityBar(ctx, viewW, isMuted, isFullscreen) {
      if (!this.isTouchMode) return;
      const btns = this.getUtilityButtons(viewW);
      for (const b of btns) {
        const active = (b.action === "mute" && isMuted) || (b.action === "fullscreen" && isFullscreen);
        const flash = (this.tapFlash[b.action] || 0) > 0;
        const bg = flash ? "rgba(185, 130, 40, 0.9)" : active ? "rgba(65, 95, 135, 0.88)" : "rgba(18, 22, 34, 0.86)";
        C.drawRoundedRect(ctx, b.x, b.y, b.w, b.h, 6, bg, C.COLOR_PANEL_BORDER_LIGHT, 1);

        ctx.font = C.font(10, { bold: true });
        ctx.fillStyle = b.action === "mute" && isMuted ? "#ff9898" : C.COLOR_WHITE;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const lbl = b.action === "mute" ? (isMuted ? "Mute" : "Suara") : b.label;
        ctx.fillText(lbl, b.x + b.w / 2, b.y + b.h / 2);
      }
    }

    drawControls(ctx, viewW, viewH, player, combatMgr, nearbyNpc) {
      if (!this.isTouchMode || !player || player.is_dead) return;

      // 1. Virtual Joystick (left thumb)
      const [defX, defY] = this.getDefaultJoystickCenter(viewH);
      const jx = this.joystickPointerId !== null ? this.originX : defX;
      const jy = this.joystickPointerId !== null ? this.originY : defY;
      const kx = this.joystickPointerId !== null ? this.stickX : defX;
      const ky = this.joystickPointerId !== null ? this.stickY : defY;

      ctx.save();
      ctx.beginPath();
      ctx.arc(jx, jy, this.baseRadius, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(18, 22, 34, 0.42)";
      ctx.fill();
      ctx.strokeStyle = this.isSprinting ? "#ff9c38" : "rgba(195, 175, 135, 0.58)";
      ctx.lineWidth = this.isSprinting ? 3 : 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(kx, ky, this.knobRadius, 0, Math.PI * 2);
      ctx.fillStyle = this.joystickPointerId !== null ? "rgba(245, 197, 66, 0.72)" : "rgba(215, 220, 235, 0.36)";
      ctx.fill();
      ctx.strokeStyle = "#f5c542";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.font = C.font(9, { bold: true });
      ctx.fillStyle = this.isSprinting ? "#ffd278" : "rgba(235, 235, 240, 0.7)";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(this.isSprinting ? "SPRINT" : "GERAK", jx, jy + this.baseRadius + 5);
      ctx.restore();

      // 2. Action Buttons (right thumb)
      const btns = this.getActionButtons(viewW, viewH, nearbyNpc);
      for (const b of btns) {
        const flash = (this.tapFlash[b.action] || 0) > 0;
        let cdRatio = 0.0;
        if (b.action === "attack" && combatMgr) cdRatio = combatMgr.attackCdTimer / combatMgr.attackCooldown;
        else if (b.action === "skill" && combatMgr) cdRatio = combatMgr.skillCdTimer / combatMgr.skillCooldown;
        else if (b.action === "dodge") cdRatio = player.roll_cd_timer / player.roll_cooldown;

        ctx.save();
        ctx.beginPath();
        ctx.arc(b.cx, b.cy, b.r, 0, Math.PI * 2);
        ctx.fillStyle = flash ? "rgba(255, 225, 130, 0.85)" : b.fill;
        ctx.fill();
        ctx.strokeStyle = b.color;
        ctx.lineWidth = b.action === "interact" && b.active ? 3 : 2;
        ctx.stroke();

        if (cdRatio > 0.01) {
          ctx.beginPath();
          ctx.moveTo(b.cx, b.cy);
          ctx.arc(b.cx, b.cy, b.r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, cdRatio));
          ctx.closePath();
          ctx.fillStyle = "rgba(0, 0, 0, 0.58)";
          ctx.fill();
        }

        ctx.textAlign = "center";
        ctx.textBaseline = b.sub ? "bottom" : "middle";
        ctx.font = C.font(b.action === "attack" ? 11 : 10, { bold: true });
        ctx.fillStyle = b.active || b.action !== "interact" ? C.COLOR_WHITE : "#9aa2b8";
        ctx.fillText(b.label, b.cx, b.sub ? b.cy + 2 : b.cy);

        if (b.sub) {
          ctx.textBaseline = "top";
          ctx.font = C.font(8, { bold: true });
          ctx.fillStyle = "#ffe69e";
          ctx.fillText(b.sub, b.cx, b.cy + 4);
        }
        ctx.restore();
      }
    }
  }

  global.OakhavenMobile = new MobileControls();
})(window);

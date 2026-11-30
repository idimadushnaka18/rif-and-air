/**
 * RIF-AIR REALISTIC 3D SPLIT A/C WIRING SYSTEM ENGINE
 * Built with Three.js (r128) & WebGL
 * 
 * Features:
 * - Genuine 3D procedural HVAC components (Compressor, Capacitors, Fan Motors, Contactor, PCB, Switch, Terminal Strip)
 * - Rotating 5-blade outdoor condenser propeller & rotating indoor squirrel-cage blower
 * - Electromagnetic contactor plunger depression animation
 * - 3D cylindrical electrical cables with orthogonal bends and current pulse animation
 * - 3D OrbitControls (Rotate, Pan, Zoom) with Touch & Mouse support
 * - Camera view presets: Front, Top, Side, Isometric, Reset
 * - Exploded view animation toggle
 * - Component click selection & interactive technical inspector HUD
 * - Full synchronization with the 2D workbench state (Main Line, 20s Delay, Fan Speeds)
 */

window.RifAir3D = (function() {
  'use strict';

  let container = null;
  let canvas = null;
  let scene = null;
  let camera = null;
  let renderer = null;
  let controls = null;
  let animFrameId = null;

  // Component groups & references
  const components = {};
  const terminals = {};
  const wires = {};
  const pulseParticles = [];
  
  // State
  const state = {
    isInitialized: false,
    isExploded: false,
    activeComponent: null,
    isLive: false,
    outdoorActive: false,
    indoorSpeed: 'pcb_m', // pcb_h, pcb_m, pcb_l
    currentView: 'isometric',
    connectedWireIds: new Set()
  };

  // Materials Library
  let mats = {};

  function initMaterials() {
    mats = {
      compressorSteel: new THREE.MeshStandardMaterial({
        color: 0x11161d,
        roughness: 0.28,
        metalness: 0.88,
        envMapIntensity: 1.2
      }),
      compressorDome: new THREE.MeshStandardMaterial({
        color: 0x151a22,
        roughness: 0.22,
        metalness: 0.92
      }),
      copperTube: new THREE.MeshStandardMaterial({
        color: 0xb8652b,
        roughness: 0.2,
        metalness: 0.95
      }),
      rubberMount: new THREE.MeshStandardMaterial({
        color: 0x18181b,
        roughness: 0.85,
        metalness: 0.05
      }),
      aluminumCan: new THREE.MeshStandardMaterial({
        color: 0xc8ced6,
        roughness: 0.26,
        metalness: 0.82
      }),
      phenolicCap: new THREE.MeshStandardMaterial({
        color: 0x27272a,
        roughness: 0.7,
        metalness: 0.15
      }),
      motorHousing: new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.35,
        metalness: 0.78
      }),
      motorShaft: new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.15,
        metalness: 0.96
      }),
      fanBlade: new THREE.MeshStandardMaterial({
        color: 0x475569,
        roughness: 0.32,
        metalness: 0.75,
        side: THREE.DoubleSide
      }),
      blowerVane: new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.3,
        metalness: 0.6,
        side: THREE.DoubleSide
      }),
      contactorBody: new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.65,
        metalness: 0.2
      }),
      contactorPlunger: new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.5,
        metalness: 0.3
      }),
      terminalBrass: new THREE.MeshStandardMaterial({
        color: 0xd97706,
        roughness: 0.25,
        metalness: 0.92
      }),
      pcbSubstrate: new THREE.MeshStandardMaterial({
        color: 0x064e3b,
        roughness: 0.42,
        metalness: 0.1
      }),
      relayBody: new THREE.MeshStandardMaterial({
        color: 0x047857,
        roughness: 0.5,
        metalness: 0.2
      }),
      transformerCore: new THREE.MeshStandardMaterial({
        color: 0x3f3f46,
        roughness: 0.4,
        metalness: 0.75
      }),
      switchBody: new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.45,
        metalness: 0.1
      }),
      switchRocker: new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        roughness: 0.35,
        metalness: 0.2
      }),
      switchRockerOn: new THREE.MeshStandardMaterial({
        color: 0x10b981,
        roughness: 0.3,
        metalness: 0.2,
        emissive: 0x059669,
        emissiveIntensity: 0.4
      }),
      panelFrameOutdoor: new THREE.MeshStandardMaterial({
        color: 0x0369a1,
        roughness: 0.4,
        metalness: 0.5,
        transparent: true,
        opacity: 0.85
      }),
      panelFrameIndoor: new THREE.MeshStandardMaterial({
        color: 0x7e22ce,
        roughness: 0.4,
        metalness: 0.5,
        transparent: true,
        opacity: 0.85
      }),
      panelBacking: new THREE.MeshStandardMaterial({
        color: 0x090d16,
        roughness: 0.9,
        metalness: 0.1
      }),
      activeGlow: new THREE.MeshBasicMaterial({
        color: 0x10b981,
        transparent: true,
        opacity: 0.75
      })
    };
  }

  // ================= 3D COMPONENT BUILDERS =================

  // 1. Air Compressor (Heavy Steel Hermetic Cylinder + Dome + Ports)
  function createCompressor() {
    const group = new THREE.Group();
    group.name = 'comp-compressor';
    group.userData = {
      id: 'compressor',
      name: 'Air Compressor (Rotary Hermetic)',
      type: 'Hermetic Motor-Compressor Unit',
      function: 'Compresses low-pressure vapor refrigerant into high-pressure superheated discharge gas.',
      terminals: 'R (Run Winding) • S (Start Winding) • C (Common Switched Line)',
      connections: 'R ➜ 50µF Cap / Neutral • S ➜ 50µF Cap • C ➜ Contactor T1 Switched Live',
      assembledPos: new THREE.Vector3(-310, 275, 0),
      explodedOffset: new THREE.Vector3(-40, 30, 50)
    };

    // Body Cylinder
    const bodyGeom = new THREE.CylinderGeometry(40, 42, 105, 32);
    const body = new THREE.Mesh(bodyGeom, mats.compressorSteel);
    body.position.y = 52;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Rounded Dome Top
    const domeGeom = new THREE.SphereGeometry(40, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const dome = new THREE.Mesh(domeGeom, mats.compressorDome);
    dome.position.y = 104;
    dome.castShadow = true;
    group.add(dome);

    // Base Flange & Mounting Feet
    const baseFlange = new THREE.Mesh(new THREE.CylinderGeometry(48, 52, 6, 32), mats.compressorSteel);
    baseFlange.position.y = 3;
    group.add(baseFlange);

    // 3 Rubber Vibration Mount Feet with Steel Bolts
    const angles = [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3];
    angles.forEach(ang => {
      const foot = new THREE.Group();
      const rubber = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 8, 16), mats.rubberMount);
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 12, 12), mats.motorShaft);
      foot.add(rubber);
      foot.add(bolt);
      foot.position.set(Math.cos(ang) * 44, 4, Math.sin(ang) * 44);
      group.add(foot);
    });

    // Refrigerant Tubes (Suction stub on side, discharge stub on top)
    const suctionTube = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 26, 16), mats.copperTube);
    suctionTube.rotation.z = Math.PI / 2.2;
    suctionTube.position.set(-42, 70, 0);
    group.add(suctionTube);

    const dischargeTube = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 22, 16), mats.copperTube);
    dischargeTube.position.set(0, 134, 0);
    group.add(dischargeTube);

    // Side Terminal Cup Housing
    const termCup = new THREE.Mesh(new THREE.BoxGeometry(22, 38, 18), mats.contactorBody);
    termCup.position.set(38, 75, 12);
    group.add(termCup);

    // 3 Terminal Studs: R (Run = Red), S (Start = Blue), C (Common = Gold)
    const termConfigs = [
      { id: 'comp_r', color: 0xef4444, y: 88, name: 'R' },
      { id: 'comp_s', color: 0x3b82f6, y: 75, name: 'S' },
      { id: 'comp_c', color: 0xeab308, y: 62, name: 'C' }
    ];

    termConfigs.forEach(tc => {
      const stud = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 8, 12), mats.terminalBrass);
      stud.rotation.z = Math.PI / 2;
      stud.position.set(48, tc.y, 12);
      group.add(stud);

      const insulator = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 2, 16), new THREE.MeshBasicMaterial({ color: tc.color }));
      insulator.rotation.z = Math.PI / 2;
      insulator.position.set(44, tc.y, 12);
      group.add(insulator);

      // Save terminal world coordinate mapping
      terminals[tc.id] = new THREE.Vector3(
        group.userData.assembledPos.x + 48,
        group.userData.assembledPos.y + tc.y,
        group.userData.assembledPos.z + 12
      );
    });

    group.position.copy(group.userData.assembledPos);
    return group;
  }

  // 2. 50 µF Motor Run Capacitor (Aluminum Cylindrical Can)
  function createCapacitor50() {
    const group = new THREE.Group();
    group.name = 'comp-cap50';
    group.userData = {
      id: 'cap50',
      name: '50 µF Run Capacitor',
      type: 'Metallized Polypropylene Motor Run Capacitor',
      function: 'Creates phase-shifted magnetic field to maintain rotary compressor continuous torque.',
      terminals: 'FAN/S (Start Winding) • HERM/R (Run & Neutral Feed)',
      connections: 'FAN/S ➜ Compressor S • HERM/R ➜ Compressor R & Outdoor Strip N',
      assembledPos: new THREE.Vector3(-120, 275, 0),
      explodedOffset: new THREE.Vector3(-10, 20, 40)
    };

    // Cylindrical Can
    const can = new THREE.Mesh(new THREE.CylinderGeometry(23, 23, 85, 32), mats.aluminumCan);
    can.position.y = 42.5;
    can.castShadow = true;
    group.add(can);

    // Beveled Top Rim & Phenolic Insulator
    const rim = new THREE.Mesh(new THREE.TorusGeometry(23, 1.8, 12, 32), mats.aluminumCan);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 85;
    group.add(rim);

    const disc = new THREE.Mesh(new THREE.CylinderGeometry(21.5, 21.5, 2, 32), mats.phenolicCap);
    disc.position.y = 84;
    group.add(disc);

    // Dual Spade Terminal Posts (FAN/S on left, HERM/R on right)
    const postS = new THREE.Mesh(new THREE.BoxGeometry(7, 10, 4), mats.motorShaft);
    postS.position.set(-9, 90, 0);
    group.add(postS);

    const postR = new THREE.Mesh(new THREE.BoxGeometry(8, 10, 4), mats.motorShaft);
    postR.position.set(9, 90, 0);
    group.add(postR);

    // Terminal Anchors
    terminals['cap50_s'] = new THREE.Vector3(
      group.userData.assembledPos.x - 9,
      group.userData.assembledPos.y + 94,
      group.userData.assembledPos.z
    );
    terminals['cap50_r'] = new THREE.Vector3(
      group.userData.assembledPos.x + 9,
      group.userData.assembledPos.y + 94,
      group.userData.assembledPos.z
    );

    group.position.copy(group.userData.assembledPos);
    return group;
  }

  // 3. Outdoor Fan Motor & 5-Blade Aerodynamic Propeller
  function createOutdoorFan() {
    const group = new THREE.Group();
    group.name = 'comp-outfan';
    group.userData = {
      id: 'outfan',
      name: 'Outdoor Condenser Fan Motor & Propeller',
      type: 'Permanent Split Capacitor (PSC) Axial Condenser Motor',
      function: 'Draws ambient air across condenser coil to reject heat absorbed from indoor space.',
      terminals: 'S (Start Winding) • R (Run Winding) • C (Switched Line Input)',
      connections: 'S ➜ 3.5µF Cap PIN 1 • R ➜ 3.5µF Cap PIN 2 • C ➜ Contactor T1 Switched Live',
      assembledPos: new THREE.Vector3(120, 275, 0),
      explodedOffset: new THREE.Vector3(10, 20, 45)
    };

    // Motor Stator Housing
    const stator = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 44, 32), mats.motorHousing);
    stator.position.y = 45;
    stator.castShadow = true;
    group.add(stator);

    // Mounting Strut Legs
    const leg1 = new THREE.Mesh(new THREE.BoxGeometry(4, 55, 6), mats.contactorBody);
    leg1.position.set(-24, 25, 0);
    leg1.rotation.z = 0.25;
    group.add(leg1);

    const leg2 = new THREE.Mesh(new THREE.BoxGeometry(4, 55, 6), mats.contactorBody);
    leg2.position.set(24, 25, 0);
    leg2.rotation.z = -0.25;
    group.add(leg2);

    // Steel Motor Shaft
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 38, 16), mats.motorShaft);
    shaft.position.y = 78;
    group.add(shaft);

    // Bottom Terminal Plate (S, R, C)
    const termPlate = new THREE.Mesh(new THREE.BoxGeometry(38, 8, 12), mats.phenolicCap);
    termPlate.position.set(0, 16, 0);
    group.add(termPlate);

    const termPins = [
      { id: 'out_fan_s', x: -12, color: 0xef4444 },
      { id: 'out_fan_r', x: 0, color: 0x3b82f6 },
      { id: 'out_fan_c', x: 12, color: 0xeab308 }
    ];

    termPins.forEach(tp => {
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 6, 12), mats.terminalBrass);
      pin.position.set(tp.x, 10, 0);
      group.add(pin);

      terminals[tp.id] = new THREE.Vector3(
        group.userData.assembledPos.x + tp.x,
        group.userData.assembledPos.y + 10,
        group.userData.assembledPos.z
      );
    });

    // 5-Blade Rotating Propeller Assembly (Attached to shaft, rotates independently)
    const propellerGroup = new THREE.Group();
    propellerGroup.name = 'outdoorFanPropellerGroup';
    propellerGroup.position.set(0, 92, 0);

    // Central Aluminum Hub & Nose Spinner
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 8, 24), mats.motorShaft);
    const spinner = new THREE.Mesh(new THREE.SphereGeometry(8, 16, 12), mats.motorShaft);
    spinner.position.y = 4;
    propellerGroup.add(hub);
    propellerGroup.add(spinner);

    // 5 Curved Aerodynamic Fan Blades with Pitch Angle
    for (let i = 0; i < 5; i++) {
      const bladeGroup = new THREE.Group();
      bladeGroup.rotation.y = (i * Math.PI * 2) / 5;

      const bladeShape = new THREE.Shape();
      bladeShape.moveTo(0, 0);
      bladeShape.bezierCurveTo(8, 20, 18, 48, 14, 68);
      bladeShape.bezierCurveTo(6, 74, -6, 74, -14, 68);
      bladeShape.bezierCurveTo(-18, 48, -8, 20, 0, 0);

      const bladeGeom = new THREE.ExtrudeGeometry(bladeShape, {
        depth: 2.2,
        bevelEnabled: true,
        bevelSegments: 2,
        steps: 1,
        bevelSize: 0.6,
        bevelThickness: 0.6
      });

      const bladeMesh = new THREE.Mesh(bladeGeom, mats.fanBlade);
      bladeMesh.rotation.x = Math.PI / 2.3; // Pitch angle
      bladeMesh.rotation.z = Math.PI / 2;
      bladeMesh.position.set(12, 0, 0);
      bladeMesh.castShadow = true;
      bladeGroup.add(bladeMesh);
      propellerGroup.add(bladeGroup);
    }

    group.add(propellerGroup);
    components.outdoorPropeller = propellerGroup;

    group.position.copy(group.userData.assembledPos);
    return group;
  }

  // 4. 3.5 µF Outdoor & Indoor Fan Capacitors
  function createCapacitor35(idSuffix, assembledPos, name, terminalsMap) {
    const group = new THREE.Group();
    group.name = 'comp-cap35-' + idSuffix;
    group.userData = {
      id: 'cap35_' + idSuffix,
      name: name,
      type: 'Film Dielectric Fan Capacitor',
      function: 'Provides auxiliary phase displacement for the single-phase fan motor start winding.',
      terminals: 'PIN 1 (Start) • PIN 2 (Run / Neutral)',
      connections: idSuffix === 'out' 
        ? 'PIN 1 ➜ Outdoor Fan S • PIN 2 ➜ Outdoor Fan R & Terminal N'
        : 'PIN 1 ➜ Indoor Fan S • PIN 2 ➜ Indoor Fan R & PCB N',
      assembledPos: assembledPos,
      explodedOffset: new THREE.Vector3(20, 20, 35)
    };

    // Molded Rectangular Box Body
    const box = new THREE.Mesh(new THREE.BoxGeometry(20, 36, 16), mats.contactorBody);
    box.position.y = 18;
    box.castShadow = true;
    group.add(box);

    // Top Dual Spade Blades
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(4, 8, 2), mats.motorShaft);
    blade1.position.set(-5, 39, 0);
    group.add(blade1);

    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(4, 8, 2), mats.motorShaft);
    blade2.position.set(5, 39, 0);
    group.add(blade2);

    terminals[terminalsMap.s] = new THREE.Vector3(
      group.userData.assembledPos.x - 5,
      group.userData.assembledPos.y + 42,
      group.userData.assembledPos.z
    );
    terminals[terminalsMap.r] = new THREE.Vector3(
      group.userData.assembledPos.x + 5,
      group.userData.assembledPos.y + 42,
      group.userData.assembledPos.z
    );

    group.position.copy(group.userData.assembledPos);
    return group;
  }

  // 5. Heavy-Duty Industrial AC Contactor (With Moving Central Plunger)
  function createContactor() {
    const group = new THREE.Group();
    group.name = 'comp-contactor';
    group.userData = {
      id: 'contactor',
      name: 'AC Magnetic Contactor (Heavy Duty)',
      type: 'Definite Purpose 1-Pole / 2-Pole Contactor',
      function: 'Electromagnetically switches 230V high-current power to compressor & outdoor fan via indoor PCB L2 signal.',
      terminals: 'T1 (Switched Output) • L1 (Mains In) • A1 (Coil Feed 230V) • A2 (Coil Neutral)',
      connections: 'T1 ➜ Comp C & Fan C • L1 ➜ Terminal L1 • A1 ➜ Terminal L2 • A2 ➜ Terminal N',
      assembledPos: new THREE.Vector3(-100, 110, 0),
      explodedOffset: new THREE.Vector3(-20, -20, 50)
    };

    // Base & Enclosure
    const base = new THREE.Mesh(new THREE.BoxGeometry(62, 58, 36), mats.contactorBody);
    base.position.y = 29;
    base.castShadow = true;
    group.add(base);

    // Front Molded Cover with Window
    const frontCover = new THREE.Mesh(new THREE.BoxGeometry(48, 44, 8), mats.motorHousing);
    frontCover.position.set(0, 29, 21);
    group.add(frontCover);

    // Moving Central Plunger / Armature Block (Actuates when coil energizes)
    const plunger = new THREE.Mesh(new THREE.BoxGeometry(18, 20, 14), mats.contactorPlunger);
    plunger.position.set(0, 29, 20);
    group.add(plunger);
    components.contactorPlunger = plunger;

    // Contact Status Visual Indicator
    const indicator = new THREE.Mesh(new THREE.BoxGeometry(8, 6, 2), new THREE.MeshBasicMaterial({ color: 0x94a3b8 }));
    indicator.position.set(0, 29, 27.5);
    plunger.add(indicator);
    components.contactorIndicator = indicator;

    // Terminal Screw Blocks (T1 left, L1 right, A1 top, A2 bottom)
    const tLug = new THREE.Mesh(new THREE.BoxGeometry(8, 8, 12), mats.terminalBrass);
    tLug.position.set(-34, 29, 10);
    group.add(tLug);

    const lLug = new THREE.Mesh(new THREE.BoxGeometry(8, 8, 12), mats.terminalBrass);
    lLug.position.set(34, 29, 10);
    group.add(lLug);

    const a1Lug = new THREE.Mesh(new THREE.BoxGeometry(8, 8, 10), mats.terminalBrass);
    a1Lug.position.set(0, 60, 10);
    group.add(a1Lug);

    const a2Lug = new THREE.Mesh(new THREE.BoxGeometry(8, 8, 10), mats.terminalBrass);
    a2Lug.position.set(0, -2, 10);
    group.add(a2Lug);

    terminals['contactor_t1'] = new THREE.Vector3(
      group.userData.assembledPos.x - 34,
      group.userData.assembledPos.y + 29,
      group.userData.assembledPos.z + 10
    );
    terminals['contactor_l1'] = new THREE.Vector3(
      group.userData.assembledPos.x + 34,
      group.userData.assembledPos.y + 29,
      group.userData.assembledPos.z + 10
    );
    terminals['contactor_a1'] = new THREE.Vector3(
      group.userData.assembledPos.x,
      group.userData.assembledPos.y + 60,
      group.userData.assembledPos.z + 10
    );
    terminals['contactor_a2'] = new THREE.Vector3(
      group.userData.assembledPos.x,
      group.userData.assembledPos.y - 2,
      group.userData.assembledPos.z + 10
    );

    group.position.copy(group.userData.assembledPos);
    return group;
  }

  // 6. Outdoor 4-Pole Terminal Connector Strip (N, L1, L2, E)
  function createOutdoorTerminalStrip() {
    const group = new THREE.Group();
    group.name = 'comp-outdoor-block';
    group.userData = {
      id: 'term_block',
      name: 'Outdoor Interconnect Terminal Strip (4-Pole)',
      type: 'Barrier Screw Terminal Block',
      function: 'Interconnects power and control cables between Outdoor Condensing Unit and Indoor Unit.',
      terminals: 'N (Neutral) • L1 (230V Mains Live) • L2 (Compressor Control) • E (Earth)',
      connections: 'N ➜ Cap 50 R, Contactor A2, PCB N • L1 ➜ Contactor L1, PCB L1 • L2 ➜ Contactor A1, PCB L2',
      assembledPos: new THREE.Vector3(250, 110, 0),
      explodedOffset: new THREE.Vector3(30, -20, 40)
    };

    // Molded Plastic Insulator Body
    const block = new THREE.Mesh(new THREE.BoxGeometry(100, 32, 16), mats.contactorBody);
    block.position.y = 16;
    block.castShadow = true;
    group.add(block);

    // 4 Inter-Pole Insulating Partition Fins
    [-25, 0, 25].forEach(fx => {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(2, 38, 20), mats.phenolicCap);
      fin.position.set(fx, 16, 2);
      group.add(fin);
    });

    // 4 Brass Clamping Terminals (N, L1, L2, E)
    const poles = [
      { id: 'term_n', x: -37.5, color: 0x3b82f6, name: 'N' },
      { id: 'term_l1', x: -12.5, color: 0xef4444, name: 'L1' },
      { id: 'term_l2', x: 12.5, color: 0xf59e0b, name: 'L2' },
      { id: 'term_e', x: 37.5, color: 0x10b981, name: 'E' }
    ];

    poles.forEach(p => {
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 6, 16), mats.terminalBrass);
      screw.position.set(p.x, 22, 5);
      group.add(screw);

      const collar = new THREE.Mesh(new THREE.BoxGeometry(10, 6, 8), new THREE.MeshBasicMaterial({ color: p.color }));
      collar.position.set(p.x, 10, 5);
      group.add(collar);

      terminals[p.id] = new THREE.Vector3(
        group.userData.assembledPos.x + p.x,
        group.userData.assembledPos.y + 22,
        group.userData.assembledPos.z + 5
      );
    });

    // Earth Grounding Lug & Wire below E
    const groundWire = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 24, 12), new THREE.MeshBasicMaterial({ color: 0x10b981 }));
    groundWire.position.set(37.5, -4, 5);
    group.add(groundWire);

    group.position.copy(group.userData.assembledPos);
    return group;
  }

  // 7. Indoor Fan Motor & Rotating Blower Wheel
  function createIndoorFan() {
    const group = new THREE.Group();
    group.name = 'comp-infan';
    group.userData = {
      id: 'infan',
      name: 'Indoor Cross-Flow Blower Fan Assembly',
      type: 'Multi-Tap PSC Tangential Blower Motor',
      function: 'Delivers filtered air across evaporator coil into conditioned room at 3 selectable speeds.',
      terminals: 'C (Common / Speed Tap) • R (Run Winding) • S (Start Winding)',
      connections: 'C ➜ PCB Speed Relay (H / M / L) • R ➜ Indoor Cap PIN 2 • S ➜ Indoor Cap PIN 1',
      assembledPos: new THREE.Vector3(-310, -210, 0),
      explodedOffset: new THREE.Vector3(-30, -30, 45)
    };

    // Motor Housing (Right side)
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 38, 24), mats.motorHousing);
    motor.rotation.z = Math.PI / 2;
    motor.position.set(40, 20, 0);
    motor.castShadow = true;
    group.add(motor);

    // Horizontal Steel Drive Shaft
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 110, 16), mats.motorShaft);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.set(-15, 20, 0);
    group.add(shaft);

    // Squirrel-Cage Cylindrical Blower Impeller (Rotates around horizontal X-axis)
    const blowerGroup = new THREE.Group();
    blowerGroup.name = 'indoorBlowerGroup';
    blowerGroup.position.set(-30, 20, 0);

    // Outer Rotor End Caps
    const endRing1 = new THREE.Mesh(new THREE.TorusGeometry(26, 1.8, 12, 32), mats.motorShaft);
    endRing1.rotation.y = Math.PI / 2;
    endRing1.position.x = -36;
    blowerGroup.add(endRing1);

    const endRing2 = new THREE.Mesh(new THREE.TorusGeometry(26, 1.8, 12, 32), mats.motorShaft);
    endRing2.rotation.y = Math.PI / 2;
    endRing2.position.x = 36;
    blowerGroup.add(endRing2);

    // 20 Forward-Curved Air Vanes Spaced Around Perimeter
    for (let v = 0; v < 20; v++) {
      const ang = (v * Math.PI * 2) / 20;
      const vane = new THREE.Mesh(new THREE.BoxGeometry(70, 1.2, 5), mats.blowerVane);
      vane.position.set(0, Math.cos(ang) * 24, Math.sin(ang) * 24);
      vane.rotation.x = -ang + 0.45; // Curved aerodynamic bite
      blowerGroup.add(vane);
    }

    group.add(blowerGroup);
    components.indoorBlower = blowerGroup;

    // Bottom Electrical Terminals (C, R, S)
    const termPlate = new THREE.Mesh(new THREE.BoxGeometry(36, 8, 12), mats.phenolicCap);
    termPlate.position.set(40, -10, 0);
    group.add(termPlate);

    const termPins = [
      { id: 'in_fan_c', x: 28, color: 0xeab308 },
      { id: 'in_fan_r', x: 40, color: 0x3b82f6 },
      { id: 'in_fan_s', x: 52, color: 0xef4444 }
    ];

    termPins.forEach(tp => {
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 6, 12), mats.terminalBrass);
      pin.position.set(tp.x, -16, 0);
      group.add(pin);

      terminals[tp.id] = new THREE.Vector3(
        group.userData.assembledPos.x + tp.x,
        group.userData.assembledPos.y - 16,
        group.userData.assembledPos.z
      );
    });

    group.position.copy(group.userData.assembledPos);
    return group;
  }

  // 8. Master Indoor PCB Board (With Speed Relays H/M/L, IC, Transformer, Terminals)
  function createIndoorPCB() {
    const group = new THREE.Group();
    group.name = 'comp-pcb';
    group.userData = {
      id: 'pcb',
      name: 'Indoor Master Microcontroller PCB',
      type: 'Embedded AC Mainboard Controller',
      function: 'Interprets remote/temp settings, controls indoor fan speeds, and switches outdoor compressor via relay L2.',
      terminals: 'H/M/L (Fan Speed Relays) • L1 (230V In) • L2 (Compressor Trigger) • N (Neutral Bus)',
      connections: 'H/M/L ➜ Indoor Fan C • L1 ➜ Mains L • L2 ➜ Outdoor Terminal L2 • N ➜ Mains N & Terminal N',
      assembledPos: new THREE.Vector3(120, -210, 0),
      explodedOffset: new THREE.Vector3(20, -30, 45)
    };

    // Green FR-4 Fiber PCB Substrate
    const board = new THREE.Mesh(new THREE.BoxGeometry(140, 95, 3.5), mats.pcbSubstrate);
    board.position.set(0, 10, 1.75);
    board.castShadow = true;
    group.add(board);

    // 3 Fan Speed Relays (H, L, M)
    const relayGeom = new THREE.BoxGeometry(18, 16, 14);
    const relayConfigs = [
      { id: 'pcb_h', x: -44, name: 'H' },
      { id: 'pcb_l', x: -22, name: 'L' },
      { id: 'pcb_m', x: 0, name: 'M' }
    ];

    relayConfigs.forEach(rc => {
      const relay = new THREE.Mesh(relayGeom, mats.relayBody);
      relay.position.set(rc.x, -12, 10);
      group.add(relay);

      const pin = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 4, 12), mats.terminalBrass);
      pin.position.set(rc.x, -28, 6);
      group.add(pin);

      terminals[rc.id] = new THREE.Vector3(
        group.userData.assembledPos.x + rc.x,
        group.userData.assembledPos.y - 28,
        group.userData.assembledPos.z + 6
      );
    });

    // High Voltage Terminal Block (L2, L1, N)
    const hvBlock = new THREE.Mesh(new THREE.BoxGeometry(16, 52, 14), mats.contactorBody);
    hvBlock.position.set(52, 12, 10);
    group.add(hvBlock);

    const hvPoles = [
      { id: 'pcb_l2', y: 30, color: 0xf59e0b },
      { id: 'pcb_l1', y: 12, color: 0xef4444 },
      { id: 'pcb_n', y: -6, color: 0x3b82f6 }
    ];

    hvPoles.forEach(hp => {
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 4, 12), mats.terminalBrass);
      screw.rotation.z = Math.PI / 2;
      screw.position.set(62, hp.y, 10);
      group.add(screw);

      terminals[hp.id] = new THREE.Vector3(
        group.userData.assembledPos.x + 62,
        group.userData.assembledPos.y + hp.y,
        group.userData.assembledPos.z + 10
      );
    });

    // Step-Down Transformer
    const trans = new THREE.Mesh(new THREE.BoxGeometry(28, 26, 20), mats.transformerCore);
    trans.position.set(-42, 34, 13);
    group.add(trans);

    // Microcontroller IC Chip
    const mcu = new THREE.Mesh(new THREE.BoxGeometry(32, 12, 4), mats.phenolicCap);
    mcu.position.set(6, 32, 5.5);
    group.add(mcu);

    // Electrolytic Filter Capacitors (Blue cylinders)
    const capMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.3 });
    const cap1 = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 18, 16), capMat);
    cap1.position.set(-16, 34, 12);
    group.add(cap1);

    // Power Indicator LED
    const pcbLed = new THREE.Mesh(new THREE.SphereGeometry(3, 16, 16), new THREE.MeshBasicMaterial({ color: 0x475569 }));
    pcbLed.position.set(-2, 18, 6);
    group.add(pcbLed);
    components.pcbLed = pcbLed;

    group.position.copy(group.userData.assembledPos);
    return group;
  }

  // 9. Main Isolator Switch (Wall Mount with Rocker & Terminals E, N, L)
  function createMainSwitch() {
    const group = new THREE.Group();
    group.name = 'comp-mainswitch';
    group.userData = {
      id: 'mainswitch',
      name: 'Main Double-Pole Power Isolator Switch',
      type: '230V AC Mains Wall Isolator',
      function: 'Safely connects / disconnects utility 230V AC Live, Neutral and Earth from the building consumer unit.',
      terminals: 'L (Live Line) • N (Neutral Line) • E (Protective Earth)',
      connections: 'L ➜ PCB L1 • N ➜ PCB N & Terminal N • E ➜ Outdoor Terminal E',
      assembledPos: new THREE.Vector3(330, -290, 0),
      explodedOffset: new THREE.Vector3(30, -30, 40)
    };

    // Switch Plate Enclosure
    const plate = new THREE.Mesh(new THREE.BoxGeometry(54, 62, 14), mats.switchBody);
    plate.position.y = 20;
    plate.castShadow = true;
    group.add(plate);

    // Rocker Switch Toggle
    const rocker = new THREE.Mesh(new THREE.BoxGeometry(14, 22, 6), mats.switchRocker);
    rocker.position.set(-10, 24, 9);
    rocker.rotation.x = -0.2; // OFF state tilt
    group.add(rocker);
    components.mainSwitchRocker = rocker;

    // Terminals E, N, L
    const swTerminals = [
      { id: 'main_sw_e', x: 12, y: 38, color: 0x10b981 },
      { id: 'main_sw_n', x: -12, y: -2, color: 0x3b82f6 },
      { id: 'main_sw_l', x: 12, y: -2, color: 0xef4444 }
    ];

    swTerminals.forEach(st => {
      const lug = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 4, 12), mats.terminalBrass);
      lug.position.set(st.x, st.y, 8);
      group.add(lug);

      terminals[st.id] = new THREE.Vector3(
        group.userData.assembledPos.x + st.x,
        group.userData.assembledPos.y + st.y,
        group.userData.assembledPos.z + 8
      );
    });

    group.position.copy(group.userData.assembledPos);
    return group;
  }

  // 10. Technical Dual-Tier Mounting Backplate Panels
  function createBackingPanels() {
    const group = new THREE.Group();

    // Outdoor Unit Backplate (Top)
    const outdoorBack = new THREE.Mesh(new THREE.BoxGeometry(840, 360, 6), mats.panelBacking);
    outdoorBack.position.set(0, 240, -6);
    outdoorBack.receiveShadow = true;
    group.add(outdoorBack);

    const outdoorBorder = new THREE.Mesh(new THREE.BoxGeometry(846, 366, 2), mats.panelFrameOutdoor);
    outdoorBorder.position.set(0, 240, -8);
    group.add(outdoorBorder);

    // Indoor Unit Backplate (Bottom)
    const indoorBack = new THREE.Mesh(new THREE.BoxGeometry(840, 360, 6), mats.panelBacking);
    indoorBack.position.set(0, -180, -6);
    indoorBack.receiveShadow = true;
    group.add(indoorBack);

    const indoorBorder = new THREE.Mesh(new THREE.BoxGeometry(846, 366, 2), mats.panelFrameIndoor);
    indoorBorder.position.set(0, -180, -8);
    group.add(indoorBorder);

    // Architectural Center Partition Bar
    const partition = new THREE.Mesh(new THREE.BoxGeometry(850, 12, 10), mats.motorHousing);
    partition.position.set(0, 30, -3);
    group.add(partition);

    return group;
  }

  // ================= 3D CYLINDRICAL CABLES (WIRING) =================

  const WIRE_SPECS = [
    { id: 'ac-w1', from: 'comp_s', to: 'cap50_s', color: 0x3b82f6, waypoints: [[-220, 350, 20]] },
    { id: 'ac-w2', from: 'comp_r', to: 'cap50_r', color: 0xef4444, waypoints: [[-200, 365, 25]] },
    { id: 'ac-w3', from: 'comp_c', to: 'contactor_t1', color: 0xeab308, waypoints: [[-350, 200, 20], [-220, 105, 20]] },
    { id: 'ac-w4', from: 'cap50_r', to: 'term_n', color: 0x3b82f6, waypoints: [[-110, 200, 18], [150, 200, 18], [212, 150, 18]] },
    { id: 'ac-w5', from: 'out_fan_s', to: 'cap35_s', color: 0xef4444, waypoints: [[106, 200, 20], [335, 200, 20]] },
    { id: 'ac-w6', from: 'out_fan_r', to: 'cap35_r', color: 0x3b82f6, waypoints: [[120, 190, 22], [345, 190, 22]] },
    { id: 'ac-w7', from: 'out_fan_c', to: 'contactor_t1', color: 0xeab308, waypoints: [[134, 160, 24], [-60, 160, 24]] },
    { id: 'ac-w8', from: 'cap35_r', to: 'term_n', color: 0x3b82f6, waypoints: [[360, 260, 18], [360, 100, 18]] },
    { id: 'ac-w9', from: 'contactor_a2', to: 'term_n', color: 0x3b82f6, waypoints: [[-100, 40, 15], [212, 40, 15]] },
    { id: 'ac-w10', from: 'contactor_l1', to: 'term_l1', color: 0xef4444, waypoints: [[-70, 70, 18], [238, 70, 18]] },
    { id: 'ac-w11', from: 'contactor_a1', to: 'term_l2', color: 0xf59e0b, waypoints: [[-100, 175, 22], [264, 175, 22]] },
    { id: 'ac-w12', from: 'term_l1', to: 'pcb_l1', color: 0xef4444, waypoints: [[238, -50, 20], [200, -195, 20]] },
    { id: 'ac-w13', from: 'term_l2', to: 'pcb_l2', color: 0xf59e0b, waypoints: [[264, -50, 24], [220, -175, 24]] },
    { id: 'ac-w14', from: 'term_n', to: 'pcb_n', color: 0x3b82f6, waypoints: [[212, -50, 16], [190, -215, 16]] },
    { id: 'ac-w15', from: 'main_sw_l', to: 'pcb_l1', color: 0xef4444, waypoints: [[364, -240, 20], [210, -195, 20]] },
    { id: 'ac-w16', from: 'main_sw_n', to: 'pcb_n', color: 0x3b82f6, waypoints: [[336, -260, 18], [210, -215, 18]] },
    { id: 'ac-w17', from: 'in_fan_s', to: 'in_cap_s', color: 0xef4444, waypoints: [[-240, -210, 15]] },
    { id: 'ac-w18', from: 'in_fan_r', to: 'in_cap_r', color: 0x3b82f6, waypoints: [[-230, -235, 18]] },
    { id: 'ac-w19', from: 'in_cap_r', to: 'pcb_n', color: 0x3b82f6, waypoints: [[-145, -310, 18], [170, -310, 18]] },
    { id: 'ac-w20', from: 'in_fan_c', to: 'pcb_l', color: 0xeab308, waypoints: [[-332, -290, 22], [98, -290, 22]] }
  ];

  function build3DWires() {
    WIRE_SPECS.forEach(spec => {
      const pStart = terminals[spec.from];
      const pEnd = terminals[spec.to];
      if (!pStart || !pEnd) return;

      const points = [pStart.clone()];
      spec.waypoints.forEach(wp => points.push(new THREE.Vector3(wp[0], wp[1], wp[2])));
      points.push(pEnd.clone());

      const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.2);
      const tubeGeom = new THREE.TubeGeometry(curve, 48, 1.8, 8, false);
      const tubeMat = new THREE.MeshStandardMaterial({
        color: spec.color,
        roughness: 0.35,
        metalness: 0.35
      });

      const tubeMesh = new THREE.Mesh(tubeGeom, tubeMat);
      tubeMesh.name = 'wire-' + spec.id;
      tubeMesh.userData = { id: spec.id, spec: spec, curve: curve };
      tubeMesh.visible = false; // Controlled by active connected set
      scene.add(tubeMesh);
      wires[spec.id] = tubeMesh;

      // Current Flow Traveling Particle
      const particle = new THREE.Mesh(
        new THREE.SphereGeometry(3.5, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      particle.visible = false;
      scene.add(particle);
      pulseParticles.push({ mesh: particle, curve: curve, progress: Math.random(), wireId: spec.id });
    });
  }

  // ================= SCENE SETUP =================

  function init(containerEl) {
    if (state.isInitialized) return;
    container = containerEl;

    // Create Canvas
    canvas = document.getElementById('threeCanvas');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'threeCanvas';
      canvas.className = 'w-full h-full block cursor-grab active:cursor-grabbing';
      container.appendChild(canvas);
    }

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 680;

    // Scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060911);

    // Camera
    camera = new THREE.PerspectiveCamera(45, width / height, 1, 4000);
    camera.position.set(0, 0, 1150);

    // Renderer
    renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // OrbitControls
    if (typeof THREE.OrbitControls !== 'undefined') {
      controls = new THREE.OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.maxDistance = 2200;
      controls.minDistance = 250;
      controls.target.set(0, 30, 0);
    }

    // Studio Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.9);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.25);
    keyLight.position.set(350, 600, 450);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x38bdf8, 0.45);
    fillLight.position.set(-400, 150, 300);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xa855f7, 0.4);
    rimLight.position.set(0, -350, 350);
    scene.add(rimLight);

    initMaterials();

    // Add Backing Panels
    scene.add(createBackingPanels());

    // Add 10 HVAC Components
    const comp = createCompressor();
    const cap50 = createCapacitor50();
    const outFan = createOutdoorFan();
    const cap35Out = createCapacitor35('out', new THREE.Vector3(335, 275, 0), '3.5 µF Outdoor Fan Capacitor', { s: 'cap35_s', r: 'cap35_r' });
    const contactor = createContactor();
    const termBlock = createOutdoorTerminalStrip();
    const inFan = createIndoorFan();
    const cap35In = createCapacitor35('in', new THREE.Vector3(-150, -210, 0), '3.5 µF Indoor Fan Capacitor', { s: 'in_cap_s', r: 'in_cap_r' });
    const pcb = createIndoorPCB();
    const mainSw = createMainSwitch();

    [comp, cap50, outFan, cap35Out, contactor, termBlock, inFan, cap35In, pcb, mainSw].forEach(c => {
      scene.add(c);
      components[c.userData.id] = c;
    });

    // Build 3D Wires
    build3DWires();

    // Setup Raycasting for Component Selection
    setupRaycaster();

    // Start Animation Loop
    startAnimationLoop();

    // Handle Window Resize
    window.addEventListener('resize', onWindowResize);

    state.isInitialized = true;
    setCameraPreset('isometric');
  }

  function onWindowResize() {
    if (!container || !renderer || !camera) return;
    const width = container.clientWidth || 960;
    const height = container.clientHeight || 680;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  }

  // ================= RAYCASTING & COMPONENT INSPECTOR =================

  function setupRaycaster() {
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    function onPointerDown(e) {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const clientX = e.clientX || (e.touches && e.touches[0].clientX);
      const clientY = e.clientY || (e.touches && e.touches[0].clientY);
      if (clientX === undefined) return;

      mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObjects(scene.children, true);

      if (intersects.length > 0) {
        // Find top component group
        let hit = intersects[0].object;
        while (hit && hit.parent && hit.parent !== scene) {
          if (hit.userData && hit.userData.id) break;
          hit = hit.parent;
        }

        if (hit && hit.userData && hit.userData.id) {
          selectComponent(hit.userData);
        }
      }
    }

    canvas.addEventListener('click', onPointerDown);
  }

  function selectComponent(userData) {
    state.activeComponent = userData.id;

    // Populate Inspector Card UI
    const titleEl = document.getElementById('inspectorCompTitle');
    const typeEl = document.getElementById('inspectorCompType');
    const funcEl = document.getElementById('inspectorCompFunc');
    const termsEl = document.getElementById('inspectorCompTerms');
    const connEl = document.getElementById('inspectorCompConn');
    const cardEl = document.getElementById('inspectorCard3D');

    if (titleEl) titleEl.innerText = userData.name;
    if (typeEl) typeEl.innerText = userData.type;
    if (funcEl) funcEl.innerText = userData.function;
    if (termsEl) termsEl.innerText = userData.terminals;
    if (connEl) connEl.innerText = userData.connections;
    if (cardEl) cardEl.classList.remove('hidden');

    // Subtle sound feedback
    if (window.playTone) {
      window.playTone(480, 'sine', 0.08, 0.1);
    }
  }

  // ================= CAMERA VIEW PRESETS =================

  function setCameraPreset(preset) {
    if (!camera || !controls) return;
    state.currentView = preset;

    const targets = {
      isometric: { x: 500, y: 400, z: 850, tx: 0, ty: 30, tz: 0 },
      front: { x: 0, y: 30, z: 1080, tx: 0, ty: 30, tz: 0 },
      top: { x: 0, y: 1150, z: 60, tx: 0, ty: 30, tz: 0 },
      side: { x: 1050, y: 30, z: 0, tx: 0, ty: 30, tz: 0 },
      reset: { x: 0, y: 0, z: 1100, tx: 0, ty: 30, tz: 0 }
    };

    const targetPos = targets[preset] || targets.isometric;

    if (window.gsap) {
      window.gsap.to(camera.position, {
        x: targetPos.x,
        y: targetPos.y,
        z: targetPos.z,
        duration: 0.9,
        ease: 'power2.inOut',
        onUpdate: () => controls.update()
      });
      window.gsap.to(controls.target, {
        x: targetPos.tx,
        y: targetPos.ty,
        z: targetPos.tz,
        duration: 0.9,
        ease: 'power2.inOut'
      });
    } else {
      camera.position.set(targetPos.x, targetPos.y, targetPos.z);
      controls.target.set(targetPos.tx, targetPos.ty, targetPos.tz);
      controls.update();
    }
  }

  // ================= EXPLODED VIEW ANIMATION =================

  function toggleExplodedView() {
    state.isExploded = !state.isExploded;
    const btn = document.getElementById('btnExplodedView');
    if (btn) {
      btn.classList.toggle('bg-purple-600', state.isExploded);
      btn.classList.toggle('text-white', state.isExploded);
    }

    Object.values(components).forEach(compGroup => {
      if (!compGroup.userData || !compGroup.userData.assembledPos) return;

      const basePos = compGroup.userData.assembledPos;
      const offset = compGroup.userData.explodedOffset || new THREE.Vector3(0, 0, 30);
      const targetPos = state.isExploded 
        ? new THREE.Vector3().addVectors(basePos, offset)
        : basePos;

      if (window.gsap) {
        window.gsap.to(compGroup.position, {
          x: targetPos.x,
          y: targetPos.y,
          z: targetPos.z,
          duration: 0.8,
          ease: 'power2.out'
        });
      } else {
        compGroup.position.copy(targetPos);
      }
    });

    if (window.showToast) {
      window.showToast(state.isExploded ? '🚀 3D Exploded View Activated' : '📦 3D Assembled View Restored', 'info');
    }
  }

  // ================= ANIMATION & RENDER LOOP =================

  let clock = new THREE.Clock();

  function startAnimationLoop() {
    function animate() {
      animFrameId = requestAnimationFrame(animate);
      const delta = clock.getDelta();
      const time = clock.getElapsedTime();

      if (controls) controls.update();

      // 1. Outdoor Propeller Physical 3D Rotation
      if (components.outdoorPropeller) {
        if (state.isLive && state.outdoorActive) {
          components.outdoorPropeller.rotation.y += 24.0 * delta; // ~600 RPM visual spin
        }
      }

      // 2. Indoor Blower Physical 3D Rotation
      if (components.indoorBlower) {
        if (state.isLive) {
          let speedFactor = 16.0;
          if (state.indoorSpeed === 'pcb_h') speedFactor = 28.0;
          if (state.indoorSpeed === 'pcb_l') speedFactor = 10.0;
          components.indoorBlower.rotation.x += speedFactor * delta;
        }
      }

      // 3. Compressor Physical Micro-Vibration & Humming
      if (components.compressor) {
        if (state.isLive && state.outdoorActive) {
          const shakeX = (Math.random() - 0.5) * 0.9;
          const shakeY = (Math.random() - 0.5) * 0.9;
          components.compressor.position.x = components.compressor.userData.assembledPos.x + shakeX;
          components.compressor.position.y = components.compressor.userData.assembledPos.y + shakeY;
        } else {
          components.compressor.position.x = components.compressor.userData.assembledPos.x;
          components.compressor.position.y = components.compressor.userData.assembledPos.y;
        }
      }

      // 4. Electrical Current Flow Pulse Particles
      pulseParticles.forEach(p => {
        const isWireActive = state.connectedWireIds.has(p.wireId) && state.isLive;
        const isOutdoorWire = parseInt(p.wireId.replace('ac-w', '')) <= 14;
        const isEnergized = isWireActive && (!isOutdoorWire || state.outdoorActive);

        if (isEnergized) {
          p.mesh.visible = true;
          p.progress = (p.progress + 0.65 * delta) % 1.0;
          const pt = p.curve.getPoint(p.progress);
          p.mesh.position.copy(pt);
        } else {
          p.mesh.visible = false;
        }
      });

      renderer.render(scene, camera);
    }

    animate();
  }

  // ================= PUBLIC STATE SYNCHRONIZATION APIS =================

  function syncWires(connectedSet) {
    state.connectedWireIds = new Set(connectedSet);
    Object.keys(wires).forEach(wid => {
      wires[wid].visible = state.connectedWireIds.has(wid);
    });
  }

  function setPowerState(isLive, outdoorActive, indoorSpeed) {
    state.isLive = !!isLive;
    state.outdoorActive = !!outdoorActive;
    if (indoorSpeed) state.indoorSpeed = indoorSpeed;

    // AC Contactor Plunger Mechanical Depression
    if (components.contactorPlunger) {
      const targetZ = (state.isLive && state.outdoorActive) ? 16 : 20;
      if (window.gsap) {
        window.gsap.to(components.contactorPlunger.position, { z: targetZ, duration: 0.15 });
      } else {
        components.contactorPlunger.position.z = targetZ;
      }
    }

    // Contactor Indicator color
    if (components.contactorIndicator) {
      components.contactorIndicator.material.color.setHex((state.isLive && state.outdoorActive) ? 0x38bdf8 : 0x94a3b8);
    }

    // PCB Power LED
    if (components.pcbLed) {
      components.pcbLed.material.color.setHex(state.isLive ? 0x10b981 : 0x475569);
    }

    // Main Switch Rocker Tilt
    if (components.mainSwitchRocker) {
      components.mainSwitchRocker.rotation.x = state.isLive ? 0.2 : -0.2;
      components.mainSwitchRocker.material = state.isLive ? mats.switchRockerOn : mats.switchRocker;
    }
  }

  return {
    init: init,
    resize: onWindowResize,
    setCameraPreset: setCameraPreset,
    toggleExplodedView: toggleExplodedView,
    syncWires: syncWires,
    setPowerState: setPowerState,
    getState: () => state
  };

})();

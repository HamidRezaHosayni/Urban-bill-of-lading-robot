'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface PacketItem {
  mesh: THREE.Mesh;
  curve: THREE.QuadraticBezierCurve3;
  speed: number;
  offset: number;
}

export default function LogisticsScene3D() {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / container.clientHeight,
      0.1,
      100
    );
    camera.position.set(6.5, 4.8, 7.8);
    camera.lookAt(0, 0.5, 0);

    // نورپردازی صحنه
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.9);
    scene.add(ambientLight);

    const mainLight = new THREE.DirectionalLight(0x60a5fa, 2.2);
    mainLight.position.set(8, 12, 6);
    mainLight.castShadow = true;
    scene.add(mainLight);

    const rimLight = new THREE.PointLight(0x06b6d4, 3, 25);
    rimLight.position.set(-6, 4, -5);
    scene.add(rimLight);

    // گروه اصلی برای چرخش نرم با حرکت موس
    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    // ۱. صفحه و شبکه شهری سه‌بعدی
    const baseGeo = new THREE.CylinderGeometry(4.4, 4.6, 0.22, 48);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.45,
      metalness: 0.6,
    });
    const basePlatform = new THREE.Mesh(baseGeo, baseMat);
    basePlatform.position.y = -0.15;
    basePlatform.receiveShadow = true;
    worldGroup.add(basePlatform);

    const ringGeo = new THREE.TorusGeometry(4.5, 0.045, 16, 80);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
    const outerRing = new THREE.Mesh(ringGeo, ringMat);
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = -0.02;
    worldGroup.add(outerRing);

    const gridHelper = new THREE.GridHelper(7.5, 16, 0x3b82f6, 0x1e3a8a);
    gridHelper.position.y = -0.01;
    worldGroup.add(gridHelper);

    // ۲. مدل سه‌بعدی کامیون حمل بار هوشمند
    const truckGroup = new THREE.Group();
    worldGroup.add(truckGroup);

    // شاسی کامیون
    const chassisGeo = new THREE.BoxGeometry(3.1, 0.22, 1.25);
    const chassisMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.5,
      metalness: 0.7,
    });
    const chassis = new THREE.Mesh(chassisGeo, chassisMat);
    chassis.position.set(0, 0.42, 0);
    truckGroup.add(chassis);

    // کانتینر بار (بدنه اصلی)
    const cargoGeo = new THREE.BoxGeometry(2.15, 1.18, 1.32);
    const cargoMat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      roughness: 0.25,
      metalness: 0.4,
    });
    const cargoBox = new THREE.Mesh(cargoGeo, cargoMat);
    cargoBox.position.set(-0.45, 1.12, 0);
    cargoBox.castShadow = true;
    truckGroup.add(cargoBox);

    // خط نوری روی کانتینر (نشانگر اسکن دیجیتال بارنامه)
    const cargoEdges = new THREE.EdgesGeometry(cargoGeo);
    const cargoWireMat = new THREE.LineBasicMaterial({ color: 0x38bdf8 });
    const cargoWire = new THREE.LineSegments(cargoEdges, cargoWireMat);
    cargoWire.position.copy(cargoBox.position);
    truckGroup.add(cargoWire);

    // کابین راننده
    const cabinGeo = new THREE.BoxGeometry(0.92, 0.96, 1.22);
    const cabinMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.25,
      metalness: 0.3,
    });
    const cabin = new THREE.Mesh(cabinGeo, cabinMat);
    cabin.position.set(1.12, 1.0, 0);
    cabin.castShadow = true;
    truckGroup.add(cabin);

    // شیشه جلوی کابین
    const glassGeo = new THREE.BoxGeometry(0.08, 0.42, 1.04);
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.5,
      roughness: 0.1,
      metalness: 0.9,
    });
    const windshield = new THREE.Mesh(glassGeo, glassMat);
    windshield.position.set(1.56, 1.12, 0);
    truckGroup.add(windshield);

    // چراغ‌های جلو
    const headlightGeo = new THREE.BoxGeometry(0.08, 0.14, 0.22);
    const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const leftLight = new THREE.Mesh(headlightGeo, headlightMat);
    leftLight.position.set(1.58, 0.68, 0.38);
    const rightLight = leftLight.clone();
    rightLight.position.z = -0.38;
    truckGroup.add(leftLight, rightLight);

    // چرخ‌های متحرک
    const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 24);
    wheelGeo.rotateX(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.8,
      metalness: 0.2,
    });
    const hubGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.26, 12);
    hubGeo.rotateX(Math.PI / 2);
    const hubMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      metalness: 0.8,
      roughness: 0.2,
    });

    const wheelPositions: [number, number, number][] = [
      [1.1, 0.32, 0.65],
      [1.1, 0.32, -0.65],
      [-0.85, 0.32, 0.65],
      [-0.85, 0.32, -0.65],
      [-1.55, 0.32, 0.65],
      [-1.55, 0.32, -0.65],
    ];

    const wheels: THREE.Group[] = [];
    wheelPositions.forEach(([x, y, z]) => {
      const wheelUnit = new THREE.Group();
      wheelUnit.add(new THREE.Mesh(wheelGeo, wheelMat));
      wheelUnit.add(new THREE.Mesh(hubGeo, hubMat));
      wheelUnit.position.set(x, y, z);
      truckGroup.add(wheelUnit);
      wheels.push(wheelUnit);
    });

    // ۳. برجک‌های مبدا/مقصد شهری و خطوط قوسی ارسال بارنامه
    const hubCoords = [
      new THREE.Vector3(-2.9, 0.1, -2.2),
      new THREE.Vector3(2.8, 0.1, -2.1),
      new THREE.Vector3(-2.6, 0.1, 2.4),
      new THREE.Vector3(2.7, 0.1, 2.3),
    ];

    const pillarGeo = new THREE.BoxGeometry(0.38, 0.85, 0.38);
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      emissive: 0x1e40af,
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.6,
    });

    const beaconGeo = new THREE.OctahedronGeometry(0.2);
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    const beacons: THREE.Mesh[] = [];

    hubCoords.forEach((pos) => {
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.set(pos.x, 0.42, pos.z);
      worldGroup.add(pillar);

      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.set(pos.x, 1.15, pos.z);
      worldGroup.add(beacon);
      beacons.push(beacon);
    });

    // قوس‌های اتصال نقاط شهری به کامیون/مرکز (نماد ارتباط لحظه‌ای با سامانه مرکزی)
    const centerPoint = new THREE.Vector3(0, 1.7, 0);
    const packets: PacketItem[] = [];
    const packetGeo = new THREE.SphereGeometry(0.09, 12, 12);
    const packetMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    hubCoords.forEach((start, idx) => {
      const mid = new THREE.Vector3(
        (start.x + centerPoint.x) / 2,
        2.7 + (idx % 2) * 0.45,
        (start.z + centerPoint.z) / 2
      );
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(start.x, 1.15, start.z),
        mid,
        centerPoint
      );

      const tubeGeo = new THREE.TubeGeometry(curve, 32, 0.02, 8, false);
      const tubeMat = new THREE.MeshBasicMaterial({
        color: 0x3b82f6,
        transparent: true,
        opacity: 0.45,
      });
      worldGroup.add(new THREE.Mesh(tubeGeo, tubeMat));

      const packetMesh = new THREE.Mesh(packetGeo, packetMat);
      worldGroup.add(packetMesh);
      packets.push({
        mesh: packetMesh,
        curve,
        speed: 0.25 + idx * 0.05,
        offset: idx * 0.25,
      });
    });

    // ۴. ذرات معلق داده‌های دیجیتال اطراف صحنه
    const particleCount = 90;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 2.8 + Math.random() * 3.2;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = 0.4 + Math.random() * 3.6;
      positions[i * 3 + 2] = Math.sin(angle) * radius;
    }
    const particlesGeo = new THREE.BufferGeometry();
    particlesGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const particlesMat = new THREE.PointsMaterial({
      color: 0x60a5fa,
      size: 0.075,
      transparent: true,
      opacity: 0.75,
    });
    const particles = new THREE.Points(particlesGeo, particlesMat);
    worldGroup.add(particles);

    // ۵. تطبیق خودکار رنگ‌های صحنه با تم روشن و تیره
    const syncThemeColors = () => {
      const isDark = document.documentElement.classList.contains('dark');
      baseMat.color.setHex(isDark ? 0x0b1224 : 0xe2e8f0);
      ringMat.color.setHex(isDark ? 0x3b82f6 : 0x2563eb);
      particlesMat.color.setHex(isDark ? 0x60a5fa : 0x2563eb);
      ambientLight.intensity = isDark ? 0.85 : 1.35;
      mainLight.intensity = isDark ? 2.2 : 1.9;
    };

    syncThemeColors();
    const themeObserver = new MutationObserver(syncThemeColors);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    // ۶. تعامل نرم با حرکت موس روی کادر صحنه
    let targetRotY = -0.35;
    let targetRotX = 0.08;

    const handlePointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      targetRotY = -0.35 + nx * 0.45;
      targetRotX = 0.08 + ny * 0.16;
    };

    const handlePointerLeave = () => {
      targetRotY = -0.35;
      targetRotX = 0.08;
    };

    container.addEventListener('pointermove', handlePointerMove);
    container.addEventListener('pointerleave', handlePointerLeave);

    // ۷. واکنش‌گرا بودن اندازه صحنه با تغییر ابعاد صفحه
    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width === 0 || height === 0) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    });
    resizeObserver.observe(container);

    // ۸. حلقه انیمیشن
    const clock = new THREE.Clock();
    let animationFrameId = 0;

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      // چرخش آرام کل صحنه + دنبال کردن نرم موس
      worldGroup.rotation.y += (targetRotY + Math.sin(elapsed * 0.35) * 0.12 - worldGroup.rotation.y) * 0.05;
      worldGroup.rotation.x += (targetRotX - worldGroup.rotation.x) * 0.05;

      // حرکت نرم تعلیق کامیون و چرخش چرخ‌ها
      truckGroup.position.y = Math.sin(elapsed * 2.5) * 0.04;
      wheels.forEach((w) => {
        w.rotation.z -= 0.08;
      });

      // چرخش الماس‌های بالای برجک‌های شهری
      beacons.forEach((b, i) => {
        b.rotation.y = elapsed * 1.6 + i;
        b.position.y = 1.18 + Math.sin(elapsed * 2.4 + i) * 0.08;
      });

      // حرکت بسته‌های نوری بارنامه روی قوس‌ها
      packets.forEach((p) => {
        const t = (elapsed * p.speed + p.offset) % 1;
        p.curve.getPoint(t, p.mesh.position);
      });

      // چرخش آرام ذرات پس‌زمینه
      particles.rotation.y = elapsed * 0.08;

      renderer.render(scene, camera);
    };

    animate();

    // پاک‌سازی کامل حافظه هنگام خروج از صفحه
    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
      themeObserver.disconnect();
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerleave', handlePointerLeave);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments || obj instanceof THREE.Points) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative h-[340px] sm:h-[420px] lg:h-[480px] w-full cursor-grab active:cursor-grabbing select-none"
      aria-label="نمای سه‌بعدی شبکه هوشمند صدور بارنامه شهری"
    />
  );
}
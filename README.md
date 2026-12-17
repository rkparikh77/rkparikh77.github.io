# 🤖 RAHIL PARIKH // INTERACTIVE PORTFOLIO

> **Site versions.** `master` serves the current site in two pages. The home page (`index.html`, `home.js`) is the name and the links: throw the letters off and an ANYmal C, a Skydio X2 and two Franka Pandas put them back. The work page (`work/index.html`, `stage.js`) is the 3D robot tour with all content from `content.json`. Old links such as `/#systems` are sent on to `/work/#systems`.
> The home page before this one (the tour at `/`) is on the **`tour-home`** branch.
> Home page robots: `robots.js` loads the models in `models/`, baked from MuJoCo Menagerie by `tools/bake_robot.py` (licences beside them). To re-bake: `python3 tools/bake_robot.py <path>/franka_emika_panda/panda.xml panda 2.5` and `... <humanoid-push-demo>/assets/t1/_src/locomotion/t1/xmls/t1_mjx_feetonly.xml t1 5`. `t1walk.json` is one 33-frame stride cut from `humanoid-push-demo/tests/reference/walk_converged.json` (a rollout of MuJoCo Playground's released T1 policy; not trained here, simulation only). The scene: each Panda picks the letters on its half of the floor and sets them back, carrying a letter that belongs to the other half of the name over the middle and setting it down in its partner's half, which then picks it up. Both arms can cross at once: each turns about 5° at its base (joint 1), the left towards the viewer and the right away, so the hands pass in separate depth lanes; the small Booster T1 follows the pointer when idle; when letters fall it runs to its desk in the room, sits and types `python arms.py --tidy` (the arms start on Enter, or after 4 s regardless; the page opens with the 'a' and 'i' of Rahil and the 'k' of Parikh already on the floor and the T1 already seated; it types the command once the robots have faded in, and the arms start on Enter, about 1.6 s after they appear), a terminal on its laptop and on the wall screen logs each pass and placement, and it stands and cheers when the name is whole. Sitting and cheering are hand-set joint poses; `__bot` exposes it for pose experiments. The room is a classroom drawn in code with canvas textures: a wall of two-tier blackboards chalked with the maths the page and the work run on (the IK update the arms use, rigid-body dynamics, optimal control and LQR, value functions, policy gradient, a latent world model, MPPI weights), a chalk tray, and a hardwood court lettered PENN in Penn blue #011F5B and red #990000. The lower board behind the name is left wiped so the text stays readable; the wall terminal hangs where a projector screen would. The lettering is the page's own; no official university mark (shield, split P) is used. It is one 3D room through one off-axis camera whose z = 0 plane maps onto the page at K px per metre (`view()` in `home.js`), drawn on two canvases: the room behind the text, the robots in front. The arms use damped-least-squares IK that checks itself on load (`__home().ik`, errors in mm), and hand speed (0.82 m/s) eases off when a joint passes 2.9 rad/s; `__step(seconds)`, `__knock(i, vx, vy)` and `__point(x, y)` in the console run the scene ahead for tests. The robots are skipped under reduced motion, without WebGL, and in windows under 1000 × 640. `python3 tools/test_home.py` runs the home page's self-test in headless Chrome (every letter thrown off comes home at three frame rates, and no arm joint exceeds 5 rad/s or 150 rad/s²; no robot files are fetched under reduced motion or on a phone). Loading: when the robots are going to be shown, `index.html` asks for every file `home.js` needs at once (preloads for the model files, modulepreloads for three.js), and `home.js` draws the room as soon as three.js is in, then fades the robots in when their files (about 1.4 MB gzipped) arrive. `python3 tools/test_load.py` checks that on a slow link (120 ms per request, 500 KB/s shared): the room has to be up at least 1 s before the robots (about 1.3 s and 4.6 s there; before this change nothing showed for 5.4 s).
> The previous site is kept whole on the **`legacy-site`** branch. To switch back, go to Settings → Pages and set the branch to `legacy-site` (folder `/`).
> Work page, "Inside a Franka Panda": `explode.js` pins the section and, as you scroll, takes the Panda apart into a labelled column of its links (each label is the section's own list item, placed beside its part), holds, then snaps it back together. Without WebGL, under 760 px or with reduced motion the parts stay a plain list. `node tools/test_anatomy.mjs` checks every joint range in the list against `models/panda.json`.

> Work page, Projects: `orbit.js` floats every project as a card around a Booster T1 in zero gravity (hand-set float pose, not a policy). Each card is cloth (`cloth.js`: Verlet particles, distance and bending constraints, a soft pull back to its flat shape and to its orbit), so dragging one ripples it and releasing it lets it lie flat and glide home; a click opens that project's write-up in the list below, which stays the real, accessible index. Loaded only with WebGL, a fine pointer, a window at least 900 px wide and motion allowed, when the chapter comes near; it has a Pause button. `node tools/test_cloth.mjs` checks the cloth bends without tearing, follows the hand, and is flat and home again after release.

> To edit content, change `content.json`; `tools/check-content.js` (paste into the browser console) checks every item renders and blocks claims the candidate profile rules out (old G1 numbers, the 19% lap time without "simulation", "GPT"), and `python3 tools/test_arm_mppi.py` tests the tour's arm planner (`arm.js`). Run the console check on `/work/`.
> Featured projects: put the id in `CAT.featured` (content.js) and its "My part / Result / Limits" lines under `featured` in `content.json`. Every project id must sit in exactly one group of `CAT`. A project may also carry `links`, a list of `[label, url]` pairs (PyPI, a dataset) shown after the repository link.
> `python3 tools/compress_anymal.py --check` confirms the gait recording is rounded without changing the replay. The share card `share.jpg` is a headless-Chrome capture of `/work/?share` at 1200×630.
> Analytics are off until you create a GoatCounter site and put its count URL in `<meta name="goatcounter">` in `work/index.html`; project-card opens are then counted as events.

<div align="center">

![Portfolio Banner](https://img.shields.io/badge/PORTFOLIO-LIVE-00ffff?style=for-the-badge&logo=github&logoColor=white)
![Status](https://img.shields.io/badge/STATUS-ONLINE-00ff00?style=for-the-badge)
![Version](https://img.shields.io/badge/VERSION-3.0-ff00ff?style=for-the-badge)

### 🚀 **NEXT-GENERATION INTERACTIVE PORTFOLIO**

*Control Systems Engineer | Robotics Architect | ML Developer*

[**🌐 VIEW LIVE SITE**](https://rkparikh77.github.io) | [**📧 CONTACT ME**](mailto:parikhrahil7@gmail.com) | [**💼 LINKEDIN**](https://linkedin.com/in/rahilp7)

---

</div>

## ⚡ **FEATURES**

This isn't just a portfolio—it's an **interactive experience** built to showcase cutting-edge web technologies and engineering excellence.

### 🎮 **INTERACTIVE ELEMENTS**

```ascii
┌─────────────────────────────────────────────────────────────┐
│  🤖  3D Robot with Eye Tracking                             │
│  ├─ Eyes follow your cursor in real-time                    │
│  ├─ Click to make the robot wave                            │
│  └─ WebGL-powered 3D rendering                              │
│                                                              │
│  🎮  Skill Tree Game                                         │
│  ├─ Interactive skill nodes with connections                │
│  ├─ Click skills to see related projects                    │
│  └─ Gamified visualization of expertise                     │
│                                                              │
│  👁️  Holographic 3D Effects                                  │
│  ├─ Project cards with parallax tilt                        │
│  ├─ 3D transforms on hover                                  │
│  └─ Depth perception animations                             │
│                                                              │
│  📝  Collaborative Whiteboard                                │
│  ├─ Draw, erase, and clear functionality                    │
│  ├─ Color picker and brush size control                     │
│  └─ Touch support for mobile devices                        │
└─────────────────────────────────────────────────────────────┘
```

---

## 🛠️ **TECH STACK**

<div align="center">

### **Frontend Framework**
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)

### **3D Graphics**
![Three.js](https://img.shields.io/badge/Three.js-000000?style=for-the-badge&logo=three.js&logoColor=white)
![WebGL](https://img.shields.io/badge/WebGL-990000?style=for-the-badge&logo=webgl&logoColor=white)

### **Fonts & Design**
![Google Fonts](https://img.shields.io/badge/Google_Fonts-4285F4?style=for-the-badge&logo=google&logoColor=white)
![Custom CSS](https://img.shields.io/badge/Custom_CSS-00ffff?style=for-the-badge&logo=css3&logoColor=white)

### **Hosting**
![GitHub Pages](https://img.shields.io/badge/GitHub_Pages-181717?style=for-the-badge&logo=github&logoColor=white)

</div>

---

## 📊 **PERFORMANCE METRICS**

<div align="center">

| Metric | Value | Status |
|--------|-------|--------|
| **Network Latency Optimization** | 70% | ✅ Reduced from 5s to <1.5s |
| **ML Model Accuracy** | 90% | ✅ Directional prediction |
| **Data Processing Speed** | 100K+ pts/sec | ✅ <75ms processing time |
| **Code Quality** | A+ | ✅ Clean, modular architecture |

</div>

---

## 🎨 **DESIGN PHILOSOPHY**

### **Cyberpunk Aesthetic**
- **Primary Colors:** Cyan (`#00ffff`), Magenta (`#ff00ff`), Yellow (`#ffff00`)
- **Typography:** Orbitron (headings) + Rajdhani (body)
- **Effects:** Glitch animations, holographic grids, particle systems, scanlines

### **User Experience**
- ⚡ **Lightning fast** - Optimized rendering
- 📱 **Fully responsive** - Works on all devices
- ♿ **Accessible** - Semantic HTML and ARIA labels
- 🎯 **Interactive** - Multiple engagement points

---

## 📁 **PROJECT STRUCTURE**

```
rkparikh77.github.io/
│
├── index.html                 # Home page (name, links, robots)
├── work/index.html            # Work page (robot tour and all content)
├── README.md                  # This file
│
└── Features/
    ├── 3D Robot (Three.js)    # Interactive WebGL robot
    ├── Skill Tree Game        # Visual skill connections
    ├── Holographic Cards      # 3D parallax effects
    ├── Whiteboard             # Canvas drawing tool
    └── Projects Showcase      # 8 featured projects
```

---

## 🚀 **QUICK START**

### **View the Live Portfolio**
Simply visit: **[https://rkparikh77.github.io](https://rkparikh77.github.io)**

### **Run Locally**

```bash
# Clone the repository
git clone https://github.com/rkparikh77/rkparikh77.github.io.git

# Navigate to directory
cd rkparikh77.github.io

# Open in browser
open index.html
# or
python -m http.server 8000
# Then visit http://localhost:8000
```

---

## 💡 **INTERACTIVE GUIDE**

### **🤖 Robot Interaction**
1. **Hover** your mouse over the robot → Eyes follow your cursor
2. **Click** anywhere on the robot → Watch it wave!
3. The robot floats and rotates continuously

### **🎮 Skill Tree**
1. Click any **skill node** to activate it
2. View **related projects** in the info panel below
3. See **visual connections** between related skills

### **📝 Whiteboard**
1. Click **"DRAW"** button
2. Choose a **color** from the picker
3. Adjust **brush size** with the slider
4. **Draw** on the canvas!
5. Use **"ERASE"** to remove parts or **"CLEAR"** to reset

### **👁️ Holographic Effects**
Simply **hover over project cards** to see them tilt and lift in 3D!

---

## 🎯 **FEATURED PROJECTS**

<details>
<summary><b>01 // HUMANOID LOCOMOTION</b> (2022-2024)</summary>

- Led team of 12 developers
- Inverse kinematics control for bipedal gait
- Secured prototype funding
- **Tech:** Python, C++, ROS, Gazebo, Kinematics

</details>

<details>
<summary><b>02 // PREDICTIVE ML ENGINE</b> (2024-Present)</summary>

- 90% directional accuracy
- LSTM neural networks
- Docker containerized deployment
- **Tech:** TensorFlow, scikit-learn, Docker, REST API

</details>

<details>
<summary><b>03 // AUTONOMOUS NAVIGATION</b> (2021)</summary>

- SLAM with 2D LiDAR
- 95% navigation success rate
- A* pathfinding + AMCL localization
- **Tech:** ROS, LiDAR, SLAM, C++, GMapping

</details>

<details>
<summary><b>04 // HOSPITAL MANAGEMENT SYSTEM</b> (2021)</summary>

- Full-stack application
- OAuth 2.0 authentication
- Google Maps API integration
- **Tech:** Java, SQL, REST API, OAuth 2.0

</details>

<details>
<summary><b>05 // MOTION PLANNING FOR ROBOTIC ARMS</b> (2021)</summary>

- 100% sorting accuracy
- Computer vision integration
- Forward/inverse kinematics
- **Tech:** C++, MATLAB, CV

</details>

<details>
<summary><b>06 // AI PATHFINDING ALGORITHMS</b> (2021)</summary>

- Multiple search algorithms
- Heavy Queens problem solver
- **Tech:** Java, Python, A*, Genetic Algorithms

</details>

<details>
<summary><b>07 // SOLAR PANEL REPLACEMENT ROBOT</b> (2020)</summary>

- Autonomous panel replacement
- 100% reliability rate
- **Tech:** C, C++, Controls, Sensors

</details>

<details>
<summary><b>08 // EMOTICON PROGRAMMING LANGUAGE</b> (2020)</summary>

- LLM-based emoji compiler
- WPI Hackathon project
- **Tech:** Java, C++, Kotlin, NLP

</details>

---

## 🏆 **CERTIFICATIONS**

- 🥇 **J.P. Morgan** - Software Engineering (Forage, 2026)
- 🥇 **J.P. Morgan** - Quantitative Research (Forage, 2026)
- 🥇 **Electronic Arts** - Software Engineering (Forage, 2026)
- 🥇 **Walmart USA** - Advanced Software Engineering (Forage, 2026)

---

## 📈 **IMPACT STATS**

```
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   70%    Network Latency Reduction (5s → <1.5s)          ║
║   90%    ML Prediction Accuracy (Stock Forecasting)       ║
║  100K+   Data Points Processed per Second                 ║
║   20%    Database Performance Improvement                 ║
║   25%    Reduction in Training Time (UX Improvements)     ║
║   18%    Defect Reduction (JUnit Testing)                 ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
```

---

## 👨‍💻 **ABOUT ME**

### **Rahil Parikh**
**Control Systems Software Engineer @ Bridge12 Technologies**

```python
class RahilParikh:
    def __init__(self):
        self.role = "Control Systems Software Engineer"
        self.company = "Bridge12 Technologies"
        self.education = "BS CS + Robotics Engineering @ WPI"
        self.gpa = 4.0
        self.location = "Framingham, MA"
        
    def skills(self):
        return {
            "languages": ["C++", "Python", "Java", "C", "SQL", "JavaScript"],
            "frameworks": ["ROS", "Qt", "TensorFlow", "Docker", "Kubernetes"],
            "specialties": [
                "Real-Time Control Systems",
                "ML Pipelines", 
                "Embedded Linux",
                "Distributed Systems"
            ]
        }
    
    def current_focus(self):
        return [
            "Multithreaded control software (Qt/C++/Python)",
            "Custom Linux distributions (Yocto Project)",
            "High-speed ML algorithms (100K+ pts in <75ms)",
            "Cross-platform mobile development"
        ]
```

### **Professional Experience**

**🔷 Bridge12 Technologies** (Sept 2023 - Present)
- Co-lead multithreaded control software development
- Built custom Linux distributions for NVIDIA Jetson
- Optimized network latency by 70%
- Deploy at customer sites with live debugging

**🔷 Ekotrope** (May 2022 - Oct 2022)
- Full-stack development for energy modeling SaaS
- Refactored database improving performance by 20%
- Created test suites reducing defects by 18%

**🔷 Worcester Polytechnic Institute** (Aug 2019 - May 2023)
- GPA: 4.0/4.0
- Dean's List (All Semesters)
- Presidential Scholarship
- UPE Honor Society

---

## 📞 **CONTACT**

<div align="center">

### **Let's Build Something Amazing Together**

[![Email](https://img.shields.io/badge/Email-parikhrahil7%40gmail.com-00ffff?style=for-the-badge&logo=gmail&logoColor=white)](mailto:parikhrahil7@gmail.com)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-rahilp7-0077B5?style=for-the-badge&logo=linkedin&logoColor=white)](https://linkedin.com/in/rahilp7)
[![GitHub](https://img.shields.io/badge/GitHub-rkparikh77-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/rkparikh77)
[![Portfolio](https://img.shields.io/badge/Portfolio-LIVE-ff00ff?style=for-the-badge&logo=google-chrome&logoColor=white)](https://rkparikh77.github.io)

</div>

---

## 📜 **LICENSE**

This portfolio is open source and available under the [MIT License](LICENSE).

---

## 🌟 **ACKNOWLEDGMENTS**

- **Three.js** - For the amazing 3D WebGL library
- **Google Fonts** - For Orbitron and Rajdhani typefaces
- **GitHub Pages** - For free, reliable hosting
- **The Open Source Community** - For inspiration and resources

---

## 💬 **FEEDBACK**

Found a bug? Have a suggestion? Want to collaborate?

**Open an issue** or **send me an email** - I'd love to hear from you!

---

<div align="center">

### ⚡ **BUILT WITH PASSION & PRECISION** ⚡

```
  ____        _     _ _   ____            _ _     _     
 |  _ \ __ _ | |__ (_) | |  _ \ __ _ _ __(_) | __| |__  
 | |_) / _` || '_ \| | | | |_) / _` | '__| | |/ /| '_ \ 
 |  _ < (_| || | | | | | |  __/ (_| | |  | |   < | | | |
 |_| \_\__,_||_| |_|_|_| |_|   \__,_|_|  |_|_|\_\|_| |_|
```

**© 2026 Rahil Parikh. All Rights Reserved.**

*Crafted with cutting-edge tech to showcase innovation in robotics & AI*

[![Made with Love](https://img.shields.io/badge/Made%20with-❤️-ff00ff?style=for-the-badge)](https://rkparikh77.github.io)

</div>

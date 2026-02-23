# How to Run Sindhi Songs Music Player

## The Problem
If you see the error **"Failed to load because no supported source was found"**, it means the browser cannot access the audio files.

## ✅ SOLUTION: Run a Local Web Server

### Option 1: Using Python (Recommended)

**If you have Python installed:**

1. Open **Command Prompt** or **PowerShell**
2. Navigate to your project folder:
   ```
   cd "C:\Users\ZAM\Desktop\Sindhi Songs - Copy"
   ```

3. Run one of these commands:

   **For Python 3.x:**
   ```
   python -m http.server 3000
   ```

   **For Python 2.x:**
   ```
   python -m SimpleHTTPServer 3000
   ```

4. Open your browser and go to:
   ```
   http://localhost:3000/Index.html
   ```

### Option 2: Using Node.js

**If you have Node.js installed:**

1. Install http-server globally:
   ```
   npm install -g http-server
   ```

2. Navigate to your project folder:
   ```
   cd "C:\Users\ZAM\Desktop\Sindhi Songs - Copy"
   ```

3. Run:
   ```
   http-server -p 3000
   ```

4. Open your browser and go to:
   ```
   http://localhost:3000/Index.html
   ```

### Option 3: Using VS Code Live Server

**If you use Visual Studio Code:**

1. Install the **Live Server** extension
2. Right-click on `Index.html`
3. Select **"Open with Live Server"**

### Option 4: Using PHP

**If you have PHP installed:**

1. Navigate to your project folder in Command Prompt
2. Run:
   ```
   php -S localhost:3000
   ```

3. Open your browser and go to:
   ```
   http://localhost:3000/Index.html
   ```

## 📁 Verify File Structure

Make sure your files are organized like this:

```
Sindhi Songs - Copy/
├── Index.html
├── script.js
├── style.css
└── Assets/
    ├── sadam.mp3
    ├── rajab.mp3
    ├── card1img.jpeg
    ├── card2img.jpeg
    ├── sindhisongs.png
    └── (other files...)
```

## 🔍 Troubleshooting

### Still Not Working?

1. **Check Browser Console** (Press F12):
   - Look for error messages in red
   - Check what URL is being loaded
   - Verify the path to audio files

2. **Verify Audio Files Exist**:
   - Make sure `sadam.mp3` and `rajab.mp3` are in the `Assets` folder
   - Check file names match exactly (case-sensitive on some systems)

3. **Try a Different Browser**:
   - Chrome, Firefox, or Edge usually work best
   - Make sure browser is up to date

4. **Check File Permissions**:
   - Make sure the audio files are not read-protected
   - Try copying the files to a new location

## ⚠️ Don't Open Index.html Directly!

**DO NOT** double-click `Index.html` to open it directly with `file://` protocol. This causes security restrictions that prevent audio from loading.

**ALWAYS** run through a local web server using one of the methods above!

## 🎵 After Running

Once the server is running:
1. The songs should play when you click the play button
2. The progress bar should move
3. Time should update
4. Now playing section should show track info

Enjoy your Sindhi Songs! 🎶

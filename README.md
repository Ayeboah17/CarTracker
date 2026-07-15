Vehicle Maintenance Tracker & AI Mechanic

A modern, React Native Expo application designed to help car owners track maintenance, diagnose issues with AI, and manage service history.

 Features (Completed):

 Garage & Vehicle Management:

[x] Add Vehicles: Input details like Year, Make, Model, Trim, Engine, and initial mileage.

[x] Smart Auto-Fill: Uses AI to automatically detect available engines, trims, and standard features for the specific car model.

[x] Edit Vehicle: Update mileage and manage specific features.

[x] Delete Vehicle: Remove a car and all its associated data from the garage.

 Service & Maintenance:

[x] Service Logging: Record maintenance events (Oil Change, Brakes, etc.) with date, cost, mileage, and notes.

[x] Service Health Monitor: Visual progress bars showing remaining mileage for critical service items (Oil, Timing Belt, etc.).

[x] Customizable Intervals: Adjust the km interval for specific services to match your car's schedule.

[x] Service History: View a chronological timeline of all performed maintenance.

[x] Detail View: Inspect specific service logs and delete them if necessary.

 Issue Tracking:

[x] Log Issues: Record current faults or symptoms (e.g., "Engine Noise", "Vibration").

[x] Common Faults Scanner: AI automatically scans for known issues specific to your car model/year and lists symptoms + fixes.

[x] Issue Resolution: Mark an issue as "Resolved" to automatically convert it into a Service Log with a cost and final notes.

 AI Features:

[x] AI Mechanic Chat: Context-aware chat interface. The AI knows your specific car details, features, and recent history to provide tailored advice.

[x] Guide Generator: Generate step-by-step repair guides for any topic (e.g., "Replace Alternator") specifically for your car model.

[x] Tutorials: "How-to" popups for specific vehicle features (e.g., "How to use Adaptive Cruise Control").

 Guide Library

[x] Save Guides: Keep generated guides for offline reference.

[x] PDF Attachments: Upload and attach PDF manuals or schematics to specific guides.

[x] Editing: Fully editable guides—modify steps, required tools, parts, and recommendations.

Data:

[x] Local Persistence: All data is saved locally to the device using AsyncStorage.

[x] Fuel Economy

[x] Fuel log entries (Liters/Gallons, Price).

[x] Automatic MPG / L/100km calculation.

[x] Data Management

[x] Profile Importer/Exporter: Backup your garage data to a JSON file to transfer between devices.

Planned Features ( No order)

[ ] OBDII Support

[ ] Bluetooth OBD Adapter connection for real-time diagnostics.

[ ] Note: USB OBD support considered but deemed low priority due to complexity.

[ ] Mileage Tracking

[ ] Automatic mileage updates via GPS tracking.

[ ] Sync mileage directly from OBDII dongle.

[ ] Cloud Accounts: Sync data across multiple devices.

[ ] Reminders

[ ] Push notifications for upcoming service due dates or mileage thresholds.

[ ] Expanded File Support

[ ] Support for attaching images and other file types to guides (beyond just PDFs).

[ ] Automatic AI version switching if current version is unavailable or under maintenance


Tech Stack:

Framework: React Native (Expo)

UI Library: UI Kitten (Eva Design System)

Icons: Lucide React Native

AI: Google Gemini Flash 2.5 (For now)

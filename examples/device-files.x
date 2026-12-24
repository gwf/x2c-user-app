import "x2cui" with App, Ui;
#include <string.h>

// Check lookup("devices") for SDK support before using the picker.
extern int x2c_device_pick(int mode)
  __attribute__((import_module("env"), import_name("x2c_device_pick")));
extern int x2c_device_metadata(void *buffer, uint32_t capacity)
  __attribute__((import_module("env"), import_name("x2c_device_metadata")));

typedef struct DeviceFile {
  String path;
  uint64_t bytes;
  bool nameOnly;
} DeviceFile;
$array.of(DeviceFiles, DeviceFile);

// Only this helper needs to know the Wasm packet layout. Records can
// start at unaligned addresses. The next poll overwrites the buffer.
static bool decode(DeviceFiles files, char packet[], int used) {
  int pos = 0;
  while (pos < used) {
    if (used - pos < 12) return false;
    uint32_t header;
    uint64_t bytes;
    memcpy(&header, &packet[pos], 4);
    memcpy(&bytes, &packet[pos + 4], 8);
    pos += 12;
    int length = header & 0x7fffffff;
    if (!length || length > used - pos) return false;
    String path = String.new_len(&packet[pos], length);
    files.push((DeviceFile){path, bytes, (header >> 31) != 0});
    pos += length;
  }
  return true;
}

static String summary(DeviceFiles files) {
  uint64_t total = 0;
  foreach (DeviceFile file in files) {
    if (file.bytes > UINT64_MAX - total) return "Total exceeds 64 bits";
    total += file.bytes;
  }
  String count = files.len() == 1 ? "1 file" : %"$(files.len()) files";
  if (total == 1) return %"$count, 1 byte";
  return String.format("%s, %llu bytes", count, (unsigned long long)total);
}

int main(void) {
  App app = auto App.open(title: "File sizes", width: 360, height: 250);
  auto DeviceFiles files = DeviceFiles.new();
  char packet[65536];
  bool pending = false, invalid = false, folders = true;
  String message = "Choose files or a folder", first = "";

  while (app.frame()) {
    Ui ui = app.ui();
    if (pending) {
      int n = x2c_device_metadata(packet, sizeof packet);
      if (n > 0 && !invalid) invalid = n > sizeof packet || !decode(files, packet, n);
      // Drain even a rejected selection so the host can accept a new one.
      pending = n >= 0;
      if (pending) ui.request_wakeup(n ? 0.001 : 0.05);
      else if (n == -2) message = "Selection cancelled";
      else if (n != -1 || invalid) message = "Could not read selection";
      else {
        message = summary(files);
        if (files.len()) {
          DeviceFile file = files[0];
          first = file.nameOnly ? %"Name: $(file.path)" : %"Path: $(file.path)";
        }
      }
    }
    ui.column (pad: 12, gap: 8, width: fill) {
      ui.text(message);
      if (first.len()) ui.text(first, width: fill);
      if (pending) continue;
      int mode = 0;
      if (ui.button("Folder", disabled: !folders)) mode = 1;
      if (ui.button("Files")) mode = 2;
      if (!mode) continue;
      first = "";
      int result = x2c_device_pick(mode);
      if (result == -4) {
        folders = false;
        message = "Folders unavailable. Choose Files.";
      } else if (result == 1) {
        files.clear();
        invalid = false;
        pending = true;
        message = "Waiting for selection";
      } else message = "Picker unavailable";
      ui.request_redraw();
    }
  }
  return 0;
}

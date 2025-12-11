const NodeHelper = require("node_helper");
const SSH = require("simple-ssh");

module.exports = NodeHelper.create({
  start: function () {
    console.log("Starting node_helper for: " + this.name);
    this.config = null;
    this.timer = null;
  },

  socketNotificationReceived: function (notification, payload) {
    if (notification === "CONFIG") {
      this.config = payload;
      this.startPolling();
    }
  },

  startPolling: function () {
    // Clear existing timer if any
    if (this.timer) {
      clearInterval(this.timer);
    }

    // Initial check
    this.checkDocker();

    // Set interval
    var self = this;
    this.timer = setInterval(function () {
      self.checkDocker();
    }, this.config.interval);
  },

  checkDocker: function () {
    if (!this.config) return;

    var self = this;

    var sshConfig = {
      host: this.config.host,
      user: this.config.user
    };

    if (this.config.password) {
      sshConfig.pass = this.config.password;
    }
    if (this.config.sshKeyPath) {
      sshConfig.key = require("fs").readFileSync(this.config.sshKeyPath);
    }

    var ssh = new SSH(sshConfig);

    // Command to list all containers in a format: "Name|Status"
    // We use {{.Names}}|{{.Status}} as separator to avoid parsing issues
    var cmd = 'docker ps -a --format "{{.Names}}|{{.Status}}"';

    ssh.exec(cmd, {
      out: function (stdout) {
        self.processData(stdout);
      },
      err: function (stderr) {
        console.error("MMM-Dockerstat SSH Error: " + stderr);
        // Stderr might be just a warning, or a real error. 
        // For now, if we get stdout, we ignore stderr unless stdout is empty.
      },
      exit: function (code) {
        if (code !== 0) {
          console.error("MMM-Dockerstat SSH Exit Code: " + code);
          if (!sshConfig.pass && !sshConfig.key) {
            self.sendSocketNotification("ERROR", "SSH Auth Failed: No password or key provided?");
          }
        }
      }
    }).on('error', function (err) {
      console.error("MMM-Dockerstat Connection Error: ", err);
      self.sendSocketNotification("ERROR", "Connection failed: " + err.message);
      ssh.end();
    }).start();
  },

  processData: function (data) {
    var lines = data.split("\n");
    var result = [];

    var filter = this.config.containers || [];

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (line === "") continue;

      var parts = line.split("|");
      if (parts.length >= 2) {
        var name = parts[0];
        var status = parts[parts.length - 1]; // Status is last

        // Filter if config.containers is set
        if (filter.length > 0) {
          if (filter.indexOf(name) === -1) {
            continue; // Skip if not in list
          }
        }

        result.push({
          name: name,
          status: status
        });
      }
    }

    // Send to frontend
    this.sendSocketNotification("DOCKER_DATA", result);
  }
});

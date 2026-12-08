import {
  Component,
  OnInit,
  inject,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  computed,
  effect,
  untracked,
  signal,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';

import { FlightsService } from '../flights.service';
import { CoursesService } from '../../courses/courses.service';
import { FlightData, FlightGolfer, FlightInfo } from '../../shared/flight.model';
import { TeamData } from '../../shared/team.model';
import { TeamGolferData } from '../../shared/golfer.model';
import {
  HoleResultInput,
  MatchData,
  MatchInput,
  MatchSummary,
  RoundInput,
} from '../../shared/match.model';
import { RoundData } from '../../shared/round.model';
import { Course } from '../../shared/course.model';
import { Track } from '../../shared/track.model';
import { Tee } from '../../shared/tee.model';
import { HoleResultData } from '../../shared/hole-result.model';
import { MatchesService } from '../../matches/matches.service';
import { SeasonsService } from 'src/app/seasons/seasons.service';
import { SelectChangeEvent, Select } from 'primeng/select';
import { Bind } from 'primeng/bind';
import { Card } from 'primeng/card';
import { Button } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { DatePicker } from 'primeng/datepicker';
import { NgClass, SlicePipe, DecimalPipe } from '@angular/common';
import { ScorecardTitleLineComponent } from '../../shared/scorecard/scorecard-title-line/scorecard-title-line.component';
import { ScorecardHoleLineComponent } from '../../shared/scorecard/scorecard-hole-line/scorecard-hole-line.component';
import { ScorecardTeeInfoComponent } from '../../shared/scorecard/scorecard-tee-info/scorecard-tee-info.component';
import { ScorecardScoreLineComponent } from '../../shared/scorecard/scorecard-score-line/scorecard-score-line.component';
import { Skeleton } from 'primeng/skeleton';
import {
  computeHandicapStrokes,
  computePlayingHandicap,
  computeTeePar,
} from '../../shared/handicap';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

import { LoggerService } from 'src/app/shared/logger.service';
import { holeScoreState } from '../../shared/scorecard/hole-score';

@Component({
  selector: 'app-flight-match-create',
  templateUrl: './flight-match-create.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    Bind,
    Card,
    Button,
    Dialog,
    DatePicker,
    FormsModule,
    Select,
    NgClass,
    ScorecardTitleLineComponent,
    ScorecardHoleLineComponent,
    ScorecardTeeInfoComponent,
    ScorecardScoreLineComponent,
    Skeleton,
    SlicePipe,
    DecimalPipe,
    SectionErrorComponent,
  ],
})
export class FlightMatchCreateComponent implements OnInit {
  private log = inject(LoggerService).scoped('FlightMatchCreateComponent');
  private cdr = inject(ChangeDetectorRef);
  private flightsService = inject(FlightsService);
  private coursesService = inject(CoursesService);
  private matchesService = inject(MatchesService);
  private seasonsService = inject(SeasonsService);
  private route = inject(ActivatedRoute);

  // One flag per request, so each part of the form waits only for its own data (#278)
  /** The season's flights and the chosen flight's data and substitutes, from FlightsService. */
  readonly flightList = this.flightsService.list;
  readonly flightData = this.flightsService.data;
  private readonly flightSubstitutes = this.flightsService.substitutes;
  /** The flight whose substitutes were last requested and not yet added to its teams. */
  private substitutesPendingFor: number | null = null;
  readonly loadingFlights = computed(
    () =>
      !this.seasons.error() &&
      (!this.requestedFlights() || (!this.flightList.value() && !this.flightList.error())),
  );
  /** The course list and the chosen course's details, from CoursesService. */
  readonly courseList = this.coursesService.courses;
  readonly courseDetails = this.coursesService.course;
  readonly loadingCourses = computed(() => !this.courseList.value() && !this.courseList.error());
  readonly loadingFlight = computed(() => this.flightData.loading());
  readonly loadingCourse = computed(() => this.courseDetails.loading());
  readonly loadingAny = computed(
    () =>
      this.loadingFlights() ||
      this.loadingCourses() ||
      this.loadingFlight() ||
      this.loadingCourse(),
  );
  isSubmittingRounds = false;

  /** Matches are posted for the active season; loaded with the season list. */
  readonly seasons = this.seasonsService.seasons;

  showInstructions = false;

  selectedDate: Date = new Date();

  private flightId: number | null;
  /** Set once this page has asked for this season's flights; never offer another season's. */
  private readonly requestedFlights = signal(false);
  readonly flightOptions = computed(() =>
    this.requestedFlights() ? (this.flightList.value() ?? []) : [],
  );
  selectedFlightInfo: FlightInfo;

  selectedFlight: FlightData;

  substitutes: FlightGolfer[];

  readonly courseOptions = computed(() =>
    [...(this.courseList.value() ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
  );
  selectedCourseInfo: Course;

  selectedCourse: Course;
  selectedTrack: Track;

  private currentDate = new Date(); // new Date("2022-04-28T00:00:00-04:00"); // <-- test value
  weekOptions: string[] = [];

  selectedWeek = 1;
  selectedWeekMatches: MatchSummary[];

  selectedMatch: MatchData | MatchSummary | null;

  selectedTeam1: TeamData | null;
  selectedTeam1Golfer1: TeamGolferData | null;
  selectedTeam1Golfer1Tee: Tee | null;
  team1Golfer1Round: RoundData | null;
  selectedTeam1Golfer2: TeamGolferData | null;
  selectedTeam1Golfer2Tee: Tee | null;
  team1Golfer2Round: RoundData | null;

  selectedTeam2: TeamData | null;
  selectedTeam2Golfer1: TeamGolferData | null;
  selectedTeam2Golfer1Tee: Tee | null;
  team2Golfer1Round: RoundData | null;
  selectedTeam2Golfer2: TeamGolferData | null;
  selectedTeam2Golfer2Tee: Tee | null;
  team2Golfer2Round: RoundData | null;

  roundIdx = 0;

  constructor() {
    // List the active season's flights once the season list is in.
    effect(() => {
      const season = this.seasonsService.activeSeason();
      if (season) {
        untracked(() => this.getFlightOptions(season.year));
      }
    });

    // The flight list arrived: pick the flight named in the URL, if any
    effect(() => {
      const flights = this.flightOptions();
      untracked(() => {
        if (this.flightId && !this.selectedFlightInfo) {
          const flightInfo = flights.find((info) => info.id == this.flightId);
          if (flightInfo) {
            this.cdr.markForCheck();
            this.selectedFlightInfo = flightInfo;
            this.loadFlightData();
          }
        }
      });
    });

    // The chosen flight's data arrived (or reloaded after posting): set up teams and weeks.
    // It's copied, because the teams' golfer lists are sorted and get substitutes added.
    effect(() => {
      const data = this.flightData.value();
      untracked(() => {
        if (!data || data.id !== this.selectedFlightInfo?.id) return;
        this.cdr.markForCheck();
        this.selectedFlight = structuredClone(data);

        this.selectFlightHomeCourse();

        if (this.selectedFlight.teams) {
          for (const team of this.selectedFlight.teams) {
            team.golfers.sort((a, b) => {
              if (a.role < b.role) {
                return -1;
              } else if (a.role > b.role) {
                return 1;
              }

              if (a.golfer_name < b.golfer_name) {
                return -1;
              } else if (a.golfer_name > b.golfer_name) {
                return 1;
              }

              return 0;
            });
          }
        }

        this.substitutesPendingFor = this.selectedFlight.id;
        this.flightsService.getSubstitutes(this.selectedFlight.id);

        this.setWeekOptions();
        this.selectedWeek = this.determineCurrentWeek();
        this.setSelectedWeekMatches();

        this.clearSelectedTeam(1);
        this.clearSelectedTeam(2);
      });
    });

    // The flight's substitutes arrived: add them once to each team's golfer list
    effect(() => {
      const result = this.flightSubstitutes.value();
      untracked(() => {
        if (
          !result ||
          !this.selectedFlight ||
          this.substitutesPendingFor !== this.selectedFlight.id
        ) {
          return;
        }
        this.substitutesPendingFor = null;
        this.cdr.markForCheck();
        this.substitutes = [...result];
        this.substitutes.sort((a, b) => {
          if (a.name < b.name) {
            return -1;
          } else if (a.name > b.name) {
            return 1;
          }
          return 0;
        });

        // Add substitutes to each team golfer list
        if (this.substitutes.length > 0 && this.selectedFlight.teams) {
          for (const team of this.selectedFlight.teams) {
            for (const golfer of this.substitutes) {
              team.golfers.push({
                team_id: team.id,
                team_name: team.name,
                golfer_id: golfer.golfer_id,
                golfer_name: golfer.name,
                golfer_email: golfer.email,
                division_name: golfer.division,
                role: 'Substitute',
                handicap_index: golfer.handicap_index,
                year: team.year,
              });
            }
          }
        }
      });
    });

    // The flight's data may have arrived first, before its home course could be matched
    effect(() => {
      this.courseOptions();
      untracked(() => {
        if (this.selectedFlight && !this.selectedCourseInfo) {
          this.cdr.markForCheck();
          this.selectFlightHomeCourse();
        }
      });
    });

    // The chosen course's details: start on its front nine
    effect(() => {
      const course = this.courseDetails.value();
      untracked(() => {
        if (course && course.id === this.selectedCourseInfo?.id) {
          this.cdr.markForCheck();
          this.selectedCourse = course;
          this.selectedTrack =
            course.tracks.find((track) => track.name.toLowerCase() === 'front') ??
            this.selectedTrack;
        }
      });
    });
  }

  editMode = true;

  ngOnInit(): void {
    const paramsFlightId = this.route.snapshot.queryParamMap.get('flight_id');
    if (paramsFlightId) {
      this.flightId = Number(paramsFlightId);
    }

    this.seasonsService.getSeasons();
    this.getCourseOptions();
  }

  private getCourseOptions(): void {
    this.coursesService.getCourses();
  }

  /** Selects the selected flight's home course, if the course list has it, and loads its data. */
  private selectFlightHomeCourse(): void {
    const homeCourse = this.selectedFlight?.course?.toLowerCase();
    if (!homeCourse) return;
    const courseInfo = this.courseOptions().find((c) => c.name.toLowerCase() === homeCourse);
    if (courseInfo) {
      this.selectedCourseInfo = courseInfo;
      this.loadCourseData();
    }
  }

  onSelectedCourseChanged(selection: SelectChangeEvent): void {
    this.clearMatchRounds();
    this.selectedCourseInfo = selection.value as Course;
    this.loadCourseData();
  }

  private loadCourseData(): void {
    this.log.debug(
      `Selected course: ${this.selectedCourseInfo.name} (${this.selectedCourseInfo.year})`,
    );
    this.coursesService.getCourse(this.selectedCourseInfo.id);
  }

  onSelectedTrackChanged(selection: SelectChangeEvent): void {
    this.clearMatchRounds();
    this.selectedTrack = selection.value as Track;
    this.log.debug(
      `Selected track: ${this.selectedTrack.name} on course ${this.selectedCourse.name}`,
    );
    if (this.selectedTeam1Golfer1) {
      this.selectTeesForGolfer(this.selectedTeam1Golfer1, 1, 1);
    }
    if (this.selectedTeam1Golfer2) {
      this.selectTeesForGolfer(this.selectedTeam1Golfer2, 1, 2);
    }
    if (this.selectedTeam2Golfer1) {
      this.selectTeesForGolfer(this.selectedTeam2Golfer1, 2, 1);
    }
    if (this.selectedTeam2Golfer2) {
      this.selectTeesForGolfer(this.selectedTeam2Golfer2, 2, 2);
    }
  }

  private getFlightOptions(year: number): void {
    this.flightsService.getList(year);
    this.requestedFlights.set(true);
  }

  onSelectedFlightChanged(selection: SelectChangeEvent): void {
    this.clearMatchRounds();
    this.selectedFlightInfo = selection.value as FlightInfo;
    this.loadFlightData();
  }

  private loadFlightData(): void {
    this.log.debug(
      `Selected flight: ${this.selectedFlightInfo.name} (${this.selectedFlightInfo.year})`,
    );
    this.flightsService.getData(this.selectedFlightInfo.id);
  }

  onSelectedWeekChanged(selectedWeekChange: SelectChangeEvent): void {
    this.selectedWeek = parseInt((selectedWeekChange.value as string).split(' ')[0]);
    this.setSelectedWeekMatches();
    this.clearMatchRounds();
    this.clearSelectedTeam(1);
    this.clearSelectedTeam(2);
  }

  private determineCurrentWeek(): number {
    if (this.currentDate < this.selectedFlight.start_date) {
      return 1;
    } else {
      for (let week = this.selectedFlight.weeks; week > 1; week--) {
        const weekStartDate = new Date(this.selectedFlight.start_date);
        weekStartDate.setDate(weekStartDate.getDate() + (week - 1) * 7);
        if (this.currentDate >= weekStartDate) {
          return week;
        }
      }
    }
    return 1; // fall-through case, shouldn't be reachable
  }

  private setWeekOptions(): void {
    this.weekOptions = [];
    for (let week = 1; week <= this.selectedFlight.weeks; week++) {
      const weekStartDate = new Date(this.selectedFlight.start_date);
      weekStartDate.setDate(weekStartDate.getDate() + (week - 1) * 7);

      const nextWeekStartDate = new Date(weekStartDate);
      nextWeekStartDate.setDate(nextWeekStartDate.getDate() + 6);

      this.weekOptions.push(
        week +
          ': ' +
          weekStartDate.toLocaleString('default', { month: 'short' }) +
          ' ' +
          weekStartDate.getDate() +
          ' - ' +
          nextWeekStartDate.toLocaleString('default', { month: 'short' }) +
          ' ' +
          nextWeekStartDate.getDate(),
      );
    }
  }

  private setSelectedWeekMatches(): void {
    this.selectedMatch = null;

    this.selectedWeekMatches = [];
    if (this.selectedFlight.matches) {
      for (const match of this.selectedFlight.matches) {
        if (match.week === this.selectedWeek) {
          this.selectedWeekMatches.push(match);
        }
      }
    }
  }

  onMatchSelected() {
    this.clearSelectedTeam(1);
    this.clearSelectedTeam(2);
    if (this.selectedMatch && this.selectedFlight.teams) {
      for (const team of this.selectedFlight.teams) {
        if (team.id === this.selectedMatch.home_team_id) {
          this.selectedTeam1 = team;
        } else if (team.id === this.selectedMatch.away_team_id) {
          this.selectedTeam2 = team;
        }
      }
    }
  }

  onSelectedTeamChanged(selection: SelectChangeEvent, teamNum: number): void {
    this.selectedMatch = null;
    this.clearMatchRounds();
    this.clearSelectedTeam(teamNum);
    const selectedTeam = selection.value as TeamData;
    this.log.debug(`Selected team ${teamNum}: ${selectedTeam.name}`);
    if (teamNum === 1) {
      this.selectedTeam1 = selectedTeam;
    } else {
      this.selectedTeam2 = selectedTeam;
    }
  }

  onSelectedGolferChanged(selection: SelectChangeEvent, teamNum: number, golferNum: number): void {
    this.clearMatchRounds();
    const selectedGolfer = selection.value as TeamGolferData;
    this.log.debug(`Selected team ${teamNum} golfer ${golferNum}: ${selectedGolfer.golfer_name}`);
    if (golferNum === 1) {
      if (teamNum === 1) {
        this.selectedTeam1Golfer1 = selectedGolfer;
      } else {
        this.selectedTeam2Golfer1 = selectedGolfer;
      }
    } else {
      if (teamNum === 1) {
        this.selectedTeam1Golfer2 = selectedGolfer;
      } else {
        this.selectedTeam2Golfer2 = selectedGolfer;
      }
    }
    this.selectTeesForGolfer(selectedGolfer, teamNum, golferNum);
  }

  private selectTeesForGolfer(golfer: TeamGolferData, teamNum: number, golferNum: number): void {
    const golferTee = this.getTeeForDivision(golfer.division_name);
    if (golferTee !== undefined) {
      this.log.debug(`Selected tee for team ${teamNum} golfer ${golferNum}: ${golferTee.name}`);
      if (golferNum === 1) {
        if (teamNum === 1) {
          this.selectedTeam1Golfer1Tee = golferTee;
        } else {
          this.selectedTeam2Golfer1Tee = golferTee;
        }
      } else {
        if (teamNum === 1) {
          this.selectedTeam1Golfer2Tee = golferTee;
        } else {
          this.selectedTeam2Golfer2Tee = golferTee;
        }
      }
    }
  }

  private getTeeForDivision(name: string): Tee | undefined {
    for (const division of this.selectedFlight.divisions) {
      if (division.name.toLowerCase() === name.toLowerCase()) {
        for (const tee of this.selectedTrack.tees) {
          if (tee.id === division.primary_tee_id || tee.id === division.secondary_tee_id) {
            return tee;
          }
        }
      }
    }
    return undefined;
  }

  onSelectedTeeChanged(selection: SelectChangeEvent, teamNum: number, golferNum: number): void {
    this.clearMatchRounds();
    const selectedTee = selection.value as Tee;
    this.log.debug(`Selected tee for team ${teamNum} golfer ${golferNum}: ${selectedTee.name}`);
    if (golferNum === 1) {
      if (teamNum === 1) {
        this.selectedTeam1Golfer1Tee = selectedTee;
      } else {
        this.selectedTeam2Golfer1Tee = selectedTee;
      }
    } else {
      if (teamNum === 1) {
        this.selectedTeam1Golfer2Tee = selectedTee;
      } else {
        this.selectedTeam2Golfer2Tee = selectedTee;
      }
    }
  }

  checkValidSelections(): boolean {
    if (this.loadingAny()) {
      return false;
    }
    if (
      this.selectedCourse &&
      this.selectedTrack &&
      this.selectedTeam1 &&
      this.selectedTeam1Golfer1 &&
      this.selectedTeam1Golfer1Tee &&
      this.selectedTeam1Golfer2 &&
      this.selectedTeam1Golfer2Tee &&
      this.selectedTeam2 &&
      this.selectedTeam2Golfer1 &&
      this.selectedTeam2Golfer1Tee &&
      this.selectedTeam2Golfer2 &&
      this.selectedTeam2Golfer2Tee
    ) {
      if (!this.editMode || this.selectedMatch) {
        return true;
      }
    }
    return false;
  }

  async printScorecard() {
    window.print();
  }

  private clearMatchRounds(): void {
    this.team1Golfer1Round = null;
    this.team1Golfer2Round = null;
    this.team2Golfer1Round = null;
    this.team2Golfer2Round = null;
  }

  createMatchRounds(): void {
    if (
      this.selectedCourse &&
      this.selectedTrack &&
      this.selectedTeam1 &&
      this.selectedTeam1Golfer1 &&
      this.selectedTeam1Golfer1Tee &&
      this.selectedTeam1Golfer2 &&
      this.selectedTeam1Golfer2Tee &&
      this.selectedTeam2 &&
      this.selectedTeam2Golfer1 &&
      this.selectedTeam2Golfer1Tee &&
      this.selectedTeam2Golfer2 &&
      this.selectedTeam2Golfer2Tee
    ) {
      this.team1Golfer1Round = this.createRound(
        this.selectedCourse,
        this.selectedTrack,
        this.selectedTeam1Golfer1Tee,
        this.selectedTeam1,
        this.selectedTeam1Golfer1,
      );
      this.team2Golfer1Round = this.createRound(
        this.selectedCourse,
        this.selectedTrack,
        this.selectedTeam2Golfer1Tee,
        this.selectedTeam2,
        this.selectedTeam2Golfer1,
      );
      this.team1Golfer2Round = this.createRound(
        this.selectedCourse,
        this.selectedTrack,
        this.selectedTeam1Golfer2Tee,
        this.selectedTeam1,
        this.selectedTeam1Golfer2,
      );
      this.team2Golfer2Round = this.createRound(
        this.selectedCourse,
        this.selectedTrack,
        this.selectedTeam2Golfer2Tee,
        this.selectedTeam2,
        this.selectedTeam2Golfer2,
      );
    }
  }

  getMatchTitle(): string {
    return this.selectedCourse.name + ' - ' + this.selectedTrack.name;
  }

  getMatchSubtitle(): string {
    return new Date(this.selectedDate).toLocaleDateString('en-us', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }

  getRounds(): RoundData[] {
    return [...this.getRoundsForTeam(1), ...this.getRoundsForTeam(2)];
  }

  getRoundsForTeam(teamNum: number): RoundData[] {
    const rounds: RoundData[] = [];
    if (teamNum === 1) {
      for (const round of [this.team1Golfer1Round, this.team1Golfer2Round]) {
        if (round !== null && round !== undefined) {
          rounds.push(round);
        }
      }
    } else {
      for (const round of [this.team2Golfer1Round, this.team2Golfer2Round]) {
        if (round !== null && round !== undefined) {
          rounds.push(round);
        }
      }
    }
    return rounds;
  }

  getTeamRound(teamNum: number): RoundData {
    const teamGolferRounds: RoundData[] = [];
    const opponentGolferRounds: RoundData[] = [];
    if (teamNum === 1) {
      if (this.team1Golfer1Round) {
        teamGolferRounds.push(this.team1Golfer1Round);
      }
      if (this.team1Golfer2Round) {
        teamGolferRounds.push(this.team1Golfer2Round);
      }
      if (this.team2Golfer1Round) {
        opponentGolferRounds.push(this.team2Golfer1Round);
      }
      if (this.team2Golfer2Round) {
        opponentGolferRounds.push(this.team2Golfer2Round);
      }
    } else {
      if (this.team2Golfer1Round) {
        teamGolferRounds.push(this.team2Golfer1Round);
      }
      if (this.team2Golfer2Round) {
        teamGolferRounds.push(this.team2Golfer2Round);
      }
      if (this.team1Golfer1Round) {
        opponentGolferRounds.push(this.team1Golfer1Round);
      }
      if (this.team1Golfer2Round) {
        opponentGolferRounds.push(this.team1Golfer2Round);
      }
    }

    let teamHandicap = 0;
    for (const round of teamGolferRounds) {
      if (round.golfer_playing_handicap) {
        teamHandicap += round.golfer_playing_handicap;
      }
    }
    for (const round of opponentGolferRounds) {
      if (round.golfer_playing_handicap) {
        teamHandicap -= round.golfer_playing_handicap;
      }
    }

    const teamFirstRound = teamGolferRounds[0];
    const teamFirstRoundTee =
      teamNum === 1 ? this.selectedTeam1Golfer1Tee : this.selectedTeam2Golfer1Tee;

    const teamRound: RoundData = {
      round_id: -1, // TODO: remove placeholder?
      team_id: teamFirstRound.team_id,
      date_played: this.selectedDate,
      round_type: 'Flight',
      golfer_id: -1,
      golfer_name: teamFirstRound.team_name ? teamFirstRound.team_name : 'n/a',
      golfer_playing_handicap: teamHandicap > 0 ? teamHandicap : undefined,
      team_name: teamFirstRound.team_name,
      course_id: this.selectedCourse.id,
      course_name: this.selectedCourse.name,
      track_id: this.selectedTrack.id,
      track_name: this.selectedTrack.name,
      tee_id: teamFirstRoundTee ? teamFirstRoundTee.id : -1,
      tee_name: teamFirstRoundTee ? teamFirstRoundTee.name : 'n/a',
      tee_gender: teamFirstRoundTee ? teamFirstRoundTee.gender : 'n/a',
      tee_rating: teamFirstRoundTee ? teamFirstRoundTee.rating : -1,
      tee_slope: teamFirstRoundTee ? teamFirstRoundTee.slope : -1,
      tee_par: teamFirstRoundTee ? computeTeePar(teamFirstRoundTee) : -1,
      tee_color: teamFirstRoundTee ? teamFirstRoundTee.color : 'n/a',
      gross_score: 0, // TODO: remove placeholder?
      adjusted_gross_score: 0, // TODO: remove placeholder?
      net_score: 0, // TODO: remove placeholder?
      holes: this.createHoleResultDataForTeam(teamGolferRounds, Math.max(teamHandicap, 0)),
    };
    return teamRound;
  }

  private createRound(
    course: Course,
    track: Track,
    tee: Tee,
    team: TeamData,
    golfer: TeamGolferData,
  ): RoundData {
    const playingHandicap = computePlayingHandicap(golfer, tee);
    return {
      round_id: -1, // TODO: remove placeholder?
      team_id: team.id,
      date_played: this.selectedDate,
      round_type: 'Flight',
      golfer_id: golfer.golfer_id,
      golfer_name: golfer.golfer_name,
      golfer_playing_handicap: playingHandicap,
      team_name: team.name,
      course_id: course.id,
      course_name: course.name,
      track_id: track.id,
      track_name: track.name,
      tee_id: tee.id,
      tee_name: tee.name,
      tee_gender: tee.gender,
      tee_rating: tee.rating,
      tee_slope: tee.slope,
      tee_par: computeTeePar(tee),
      tee_color: tee.color,
      gross_score: 0, // TODO: remove placeholder?
      adjusted_gross_score: 0, // TODO: remove placeholder?
      net_score: 0, // TODO: remove placeholder?
      holes: this.createPlaceholderHoleResultDataForRound(tee, playingHandicap),
    };
  }

  getRoundSubtitle(round: RoundData): string {
    return (
      round.tee_name +
      ' | Hcp: ' +
      (round.golfer_playing_handicap ? round.golfer_playing_handicap.toFixed(0) : '--')
    );
  }

  getTeamRoundSubtitle(teamNum: number): string {
    const teamRound = this.getTeamRound(teamNum);
    if (teamRound.golfer_playing_handicap === undefined || teamRound.golfer_playing_handicap <= 0) {
      return `Hcp Strokes: --`;
    }
    return `Hcp Strokes: ${teamRound.golfer_playing_handicap}`;
  }

  private createPlaceholderHoleResultDataForRound(
    tee: Tee,
    playingHandicap: number | undefined,
  ): HoleResultData[] {
    const holeResultData: HoleResultData[] = [];
    for (const hole of tee.holes) {
      holeResultData.push({
        hole_result_id: -1, // TODO: remove placeholder?
        round_id: -1, // TODO: remove placeholder?
        tee_id: tee.id,
        hole_id: hole.id,
        number: hole.number,
        par: hole.par,
        yardage: hole.yardage,
        stroke_index: hole.stroke_index,
        handicap_strokes: computeHandicapStrokes(hole.stroke_index, playingHandicap),
        gross_score: 0, // TODO: remove placeholder?
        adjusted_gross_score: 0, // TODO: remove placeholder?
        net_score: 0, // TODO: remove placeholder?
      });
    }
    return holeResultData;
  }

  private createHoleResultDataForTeam(
    rounds: RoundData[],
    playingHandicap: number | undefined,
  ): HoleResultData[] {
    const holeResultData: HoleResultData[] = [];
    for (let holeIdx = 0; holeIdx < rounds[0].holes.length; holeIdx++) {
      let grossScore = 0;
      for (const round of rounds) {
        grossScore += round.holes[holeIdx].gross_score;
      }

      const hole = rounds[0].holes[holeIdx];
      holeResultData.push({
        hole_result_id: -1, // TODO: remove placeholder?
        round_id: -1, // TODO: remove placeholder?
        tee_id: hole.tee_id,
        hole_id: hole.hole_id,
        number: hole.number,
        par: hole.par,
        yardage: hole.yardage,
        stroke_index: hole.stroke_index,
        handicap_strokes: computeHandicapStrokes(hole.stroke_index, playingHandicap),
        gross_score: grossScore,
        adjusted_gross_score: 0, // TODO: remove placeholder?
        net_score: 0, // TODO: remove placeholder?
      });
    }
    return holeResultData;
  }

  postMatchRounds(): void {
    if (
      this.isMatchDataInvalid() ||
      !this.selectedFlight ||
      !this.selectedMatch ||
      !this.selectedCourse ||
      !this.selectedTrack ||
      !this.selectedWeek ||
      !this.selectedDate ||
      !this.selectedTeam1 ||
      !this.selectedTeam1Golfer1 ||
      !this.selectedTeam1Golfer1Tee ||
      !this.team1Golfer1Round ||
      !this.selectedTeam1Golfer2 ||
      !this.selectedTeam1Golfer2Tee ||
      !this.team1Golfer2Round ||
      !this.selectedTeam2 ||
      !this.selectedTeam2Golfer1 ||
      !this.selectedTeam2Golfer1Tee ||
      !this.team2Golfer1Round ||
      !this.selectedTeam2Golfer2 ||
      !this.selectedTeam2Golfer2Tee ||
      !this.team2Golfer2Round
    ) {
      // TODO: throw error
      this.log.error('Unable to post scores, incomplete or invalid data!');
      return;
    }
    const rounds: RoundInput[] = [];
    for (const round of [this.team1Golfer1Round, this.team1Golfer2Round]) {
      const holes: HoleResultInput[] = [];
      for (const hole of round.holes) {
        const holeResultInput: HoleResultInput = {
          hole_id: hole.hole_id,
          gross_score: hole.gross_score,
        };
        holes.push(holeResultInput);
      }
      const roundInput: RoundInput = {
        team_id: this.selectedTeam1.id,
        course_id: this.selectedCourse.id,
        track_id: this.selectedTrack.id,
        tee_id: round.tee_id,
        golfer_ids: [round.golfer_id],
        golfer_playing_handicap: round.golfer_playing_handicap,
        holes: holes,
      };
      rounds.push(roundInput);
    }
    for (const round of [this.team2Golfer1Round, this.team2Golfer2Round]) {
      const holes: HoleResultInput[] = [];
      for (const hole of round.holes) {
        const holeResultInput: HoleResultInput = {
          hole_id: hole.hole_id,
          gross_score: hole.gross_score,
        };
        holes.push(holeResultInput);
      }
      const roundInput: RoundInput = {
        team_id: this.selectedTeam2.id,
        course_id: this.selectedCourse.id,
        track_id: this.selectedTrack.id,
        tee_id: round.tee_id,
        golfer_ids: [round.golfer_id],
        golfer_playing_handicap: round.golfer_playing_handicap,
        holes: holes,
      };
      rounds.push(roundInput);
    }
    const matchInput: MatchInput = {
      match_id: this.selectedMatch.match_id,
      flight_id: this.selectedFlight.id,
      week: this.selectedWeek,
      date_played: this.selectedDate,
      home_score: this.computeTeam1Score(), // TODO: Compute in backend
      away_score: this.computeTeam2Score(), // TODO: Compute in backend
      rounds: rounds,
    };
    this.isSubmittingRounds = true;
    this.matchesService.postMatchRounds(matchInput).subscribe({
      next: () => {
        this.cdr.markForCheck();
        this.isSubmittingRounds = false;
        // Reload form data after successful submission
        this.loadFlightData();
      },
      // The error interceptor has shown the message. Show the scorecard again, with the scores
      // still entered, so the user can fix them and post again.
      error: () => {
        this.cdr.markForCheck();
        this.isSubmittingRounds = false;
      },
    });
  }

  computeTeam1Score(): number {
    let score = 0;
    const team1Round = this.getTeamRound(1);
    const team2Round = this.getTeamRound(2);

    for (let holeIdx = 0; holeIdx < 9; holeIdx++) {
      const team1HoleScore =
        team1Round.holes[holeIdx].gross_score - team1Round.holes[holeIdx].handicap_strokes;
      const team2HoleScore =
        team2Round.holes[holeIdx].gross_score - team2Round.holes[holeIdx].handicap_strokes;
      if (team1HoleScore < team2HoleScore) {
        score += 1;
      } else if (team1HoleScore == team2HoleScore) {
        score += 0.5;
      }
    }

    const netScoreDiff = this.getNetScoreDifference(team1Round, team2Round);
    if (netScoreDiff < 0) {
      score += 2;
    } else if (netScoreDiff == 0) {
      score += 1;
    }

    return score;
  }

  computeTeam2Score(): number {
    let score = 0;
    const team1Round = this.getTeamRound(1);
    const team2Round = this.getTeamRound(2);

    for (let holeIdx = 0; holeIdx < 9; holeIdx++) {
      const team1HoleScore =
        team1Round.holes[holeIdx].gross_score - team1Round.holes[holeIdx].handicap_strokes;
      const team2HoleScore =
        team2Round.holes[holeIdx].gross_score - team2Round.holes[holeIdx].handicap_strokes;
      if (team1HoleScore > team2HoleScore) {
        score += 1;
      } else if (team1HoleScore == team2HoleScore) {
        score += 0.5;
      }
    }

    const netScoreDiff = this.getNetScoreDifference(team1Round, team2Round);
    if (netScoreDiff > 0) {
      score += 2;
    } else if (netScoreDiff == 0) {
      score += 1;
    }

    return score;
  }

  /** The four golfers' holes, or undefined until the scorecard is generated */
  private matchHoles(): HoleResultData[] | undefined {
    const rounds = [
      this.team1Golfer1Round,
      this.team1Golfer2Round,
      this.team2Golfer1Round,
      this.team2Golfer2Round,
    ];
    return rounds.every((round) => round) ? rounds.flatMap((round) => round!.holes) : undefined;
  }

  /** Some hole has no score yet: Post stays disabled, without an error (#345) */
  hasEmptyHoleScores(): boolean {
    return this.matchHoles()?.some((hole) => holeScoreState(hole) === 'empty') ?? false;
  }

  /** Some entered score is outside 1 to 2 x par + handicap strokes */
  hasOutOfRangeHoleScores(): boolean {
    return this.matchHoles()?.some((hole) => holeScoreState(hole) === 'out-of-range') ?? false;
  }

  isMatchDataInvalid(): boolean {
    const holes = this.matchHoles();
    if (!holes || holes.some((hole) => holeScoreState(hole) !== 'valid')) {
      return true;
    }

    // Check other entries for validity
    return (
      !this.selectedFlight ||
      !this.selectedMatch ||
      !this.selectedCourse ||
      !this.selectedTrack ||
      !this.selectedWeek ||
      !this.selectedDate ||
      !this.selectedTeam1 ||
      !this.selectedTeam1Golfer1 ||
      !this.selectedTeam1Golfer1Tee ||
      !this.team1Golfer1Round ||
      !this.selectedTeam1Golfer2 ||
      !this.selectedTeam1Golfer2Tee ||
      !this.team1Golfer2Round ||
      !this.selectedTeam2 ||
      !this.selectedTeam2Golfer1 ||
      !this.selectedTeam2Golfer1Tee ||
      !this.team2Golfer1Round ||
      !this.selectedTeam2Golfer2 ||
      !this.selectedTeam2Golfer2Tee ||
      !this.team2Golfer2Round
    );
  }

  private getNetScoreDifference(team1Round: RoundData, team2Round: RoundData): number {
    const team1NetScore = team1Round.holes
      .map((hole) => hole.gross_score - hole.handicap_strokes)
      .reduce((prev, next) => prev + next);
    const team2NetScore = team2Round.holes
      .map((hole) => hole.gross_score - hole.handicap_strokes)
      .reduce((prev, next) => prev + next);
    return team1NetScore - team2NetScore;
  }

  private clearSelectedTeam(teamNum: number) {
    this.clearSelectedGolfer(teamNum, 1);
    this.clearSelectedGolfer(teamNum, 2);
    if (teamNum === 1) {
      this.selectedTeam1 = null;
    } else {
      this.selectedTeam2 = null;
    }
  }

  private clearSelectedGolfer(teamNum: number, golferNum: number) {
    this.clearSelectedGolferTees(teamNum, golferNum);
    if (teamNum === 1) {
      if (golferNum === 1) {
        this.selectedTeam1Golfer1 = null;
      } else {
        this.selectedTeam1Golfer2 = null;
      }
    } else {
      if (golferNum === 1) {
        this.selectedTeam2Golfer1 = null;
      } else {
        this.selectedTeam2Golfer2 = null;
      }
    }
  }

  private clearSelectedGolferTees(teamNum: number, golferNum: number) {
    this.clearMatchRounds();
    if (teamNum === 1) {
      if (golferNum === 1) {
        this.selectedTeam1Golfer1Tee = null;
      } else {
        this.selectedTeam1Golfer2Tee = null;
      }
    } else {
      if (golferNum === 1) {
        this.selectedTeam2Golfer1Tee = null;
      } else {
        this.selectedTeam2Golfer2Tee = null;
      }
    }
  }
}
